"""Tests the community database rules (database/community.sql) on a real local Postgres.

Skipped when Postgres isn't installed. Each test runs as a signed-in person by switching to the
"authenticated" role and setting who they are, the way Supabase does.
"""

import os
import pathlib
import shutil
import subprocess
import tempfile
import uuid

import pytest

ROOT = pathlib.Path(__file__).resolve().parents[2]
PGBIN = next((p for p in ["/usr/lib/postgresql/16/bin", "/usr/lib/postgresql/15/bin"] if os.path.exists(p)), None)
pytestmark = pytest.mark.skipif(not (PGBIN and shutil.which("psql")), reason="Postgres is not installed")

ALICE, BOB, CARA, DEV, MOD = (str(uuid.UUID(int=i)) for i in range(1, 6))
SECRET = "test-secret"


@pytest.fixture(scope="module")
def db():
    tmp = tempfile.mkdtemp()
    data, port = os.path.join(tmp, "data"), "5511"
    as_pg = ["su", "postgres", "-c"] if os.geteuid() == 0 else ["sh", "-c"]
    if os.geteuid() == 0:
        shutil.chown(tmp, "postgres")
    subprocess.run(as_pg + [f"{PGBIN}/initdb -D {data} -A trust -U postgres"], check=True, capture_output=True)
    subprocess.run(as_pg + [f"{PGBIN}/pg_ctl -D {data} -o '-p {port} -k {tmp}' -l {tmp}/log -w start"], check=True, capture_output=True)

    def sql(statement, who=None, ok=True):
        prefix = ""
        if who:
            prefix = f"set role authenticated; set request.jwt.claim.sub = '{who}';\n"
        r = subprocess.run(
            ["psql", "-h", tmp, "-p", port, "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-qtA", "-c", prefix + statement],
            capture_output=True, text=True,
        )
        if ok:
            assert r.returncode == 0, r.stderr
        return r.stdout.strip() if r.returncode == 0 else ("ERROR: " + r.stderr)

    for f in [ROOT / "tests" / "database" / "supabase_stub.sql", ROOT / "database" / "community.sql"]:
        r = subprocess.run(["psql", "-h", tmp, "-p", port, "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-q", "-f", str(f)],
                           capture_output=True, text=True)
        assert r.returncode == 0, r.stderr
    sql(f"insert into auth.users values ('{ALICE}','a@x'),('{BOB}','b@x'),('{CARA}','c@x'),('{DEV}','d@x'),('{MOD}','m@x')")
    sql(f"insert into community_secret (secret) values ('{SECRET}'); insert into moderators values ('{MOD}')")
    yield sql
    subprocess.run(as_pg + [f"{PGBIN}/pg_ctl -D {data} -m fast stop"], capture_output=True)
    shutil.rmtree(tmp, ignore_errors=True)


def publish(db, who, body, kind="post", status="visible", post="null", secret=SECRET):
    out = db(f"select community_publish('{secret}', '{kind}', '{body}', null, 0, '{status}', {post})->>'id'", who=who, ok=False)
    return out


def test_publishing_needs_the_workers_secret(db):
    assert "not allowed" in publish(db, ALICE, "hi", secret="wrong")
    direct = db(f"insert into posts (author, nickname, body) values ('{ALICE}', 'x', 'direct')", who=ALICE, ok=False)
    assert direct.startswith("ERROR"), "nobody can write posts directly"


def test_readers_never_see_the_author(db):
    pid = publish(db, ALICE, "Feeling low today")
    assert not pid.startswith("ERROR")
    assert db(f"select body from posts where id = '{pid}'", who=BOB) == "Feeling low today"
    assert db(f"select author from posts where id = '{pid}'", who=BOB, ok=False).startswith("ERROR")
    nick = db(f"select nickname from posts where id = '{pid}'", who=BOB)
    assert nick and " " in nick, "a random two-word nickname"
    assert db(f"select nickname from posts where id = '{publish(db, ALICE, 'Again')}'", who=BOB) == nick, "stable per person"


def test_private_crisis_posts_only_for_the_author(db):
    pid = publish(db, ALICE, "I do not want to be here", status="private")
    assert db(f"select count(*) from posts where id = '{pid}'", who=BOB) == "0"
    assert db(f"select count(*) from posts where id = '{pid}'", who=ALICE) == "1"


def test_reactions_count_without_revealing_who(db):
    pid = publish(db, ALICE, "Rough week")
    db(f"insert into reactions (post_id, kind) values ('{pid}', 'hug')", who=BOB)
    db(f"insert into reactions (post_id, kind) values ('{pid}', 'hug')", who=CARA)
    assert db(f"select n || ',' || mine from post_reactions(array['{pid}']::uuid[])", who=BOB) == "2,true"
    assert db(f"select n || ',' || mine from post_reactions(array['{pid}']::uuid[])", who=ALICE) == "2,false"
    assert db(f"select author from reactions", who=BOB, ok=False).startswith("ERROR")
    # can't react as someone else
    assert db(f"insert into reactions (post_id, kind, author) values ('{pid}', 'strength', '{CARA}')", who=BOB, ok=False).startswith("ERROR")


def test_three_reports_hide_a_post_until_a_moderator_restores_it(db):
    pid = publish(db, ALICE, "Something people reported")
    for who in (BOB, CARA):
        db(f"insert into reports (target_kind, target_id, reason) values ('post', '{pid}', 'unkind')", who=who)
    assert db(f"select status from posts where id = '{pid}'", who=MOD) == "visible"
    db(f"insert into reports (target_kind, target_id, reason) values ('post', '{pid}', 'unkind')", who=DEV)
    assert db(f"select count(*) from posts where id = '{pid}'", who=BOB) == "0", "hidden from everyone"
    assert pid in db("select id from mod_queue()", who=MOD)
    assert db("select count(*) from mod_queue()", who=BOB) == "0", "only moderators see the queue"
    assert db(f"select mod_set('post', '{pid}', 'visible')", who=BOB, ok=False).startswith("ERROR")
    db(f"select mod_set('post', '{pid}', 'visible')", who=MOD)
    assert db(f"select count(*) from posts where id = '{pid}'", who=BOB) == "1"
    # the same person can't report twice
    db(f"insert into reports (target_kind, target_id) values ('post', '{pid}')", who=BOB)
    assert db(f"insert into reports (target_kind, target_id) values ('post', '{pid}')", who=BOB, ok=False).startswith("ERROR")


def test_replies_and_deleting_your_own(db):
    pid = publish(db, ALICE, "Anyone else awake?")
    rid = publish(db, BOB, "Yes, you are not alone", kind="reply", post=f"'{pid}'")
    assert db(f"select body from replies where post_id = '{pid}'", who=CARA) == "Yes, you are not alone"
    db(f"delete from replies where id = '{rid}'", who=CARA)  # not hers: nothing happens
    assert db(f"select count(*) from replies where id = '{rid}'", who=CARA) == "1"
    assert rid in db(f"select * from my_items(array['{rid}']::uuid[])", who=BOB)
    db(f"delete from replies where id = '{rid}'", who=BOB)
    assert db(f"select count(*) from replies where id = '{rid}'", who=CARA) == "0"


def test_ban_removes_their_posts_and_stops_new_ones(db):
    pid = publish(db, DEV, "Something cruel")
    db(f"select mod_ban('post', '{pid}')", who=MOD)
    assert db(f"select count(*) from posts where id = '{pid}'", who=BOB) == "0"
    assert "banned" in publish(db, DEV, "Another one")


def test_daily_post_limit(db):
    for i in range(10):
        assert not publish(db, CARA, f"post {i}").startswith("ERROR")
    assert "daily post limit" in publish(db, CARA, "one too many")
