"""Runs the Worker's own tests (tests/worker_test.mjs) with Node, so pytest covers the Worker too."""

import pathlib
import shutil
import subprocess

import pytest

ROOT = pathlib.Path(__file__).resolve().parents[2]


@pytest.mark.skipif(not shutil.which("node"), reason="Node.js is not installed")
def test_worker():
    result = subprocess.run(["node", str(ROOT / "tests" / "worker" / "worker_test.mjs")], capture_output=True, text=True)
    assert result.returncode == 0, result.stdout + result.stderr
