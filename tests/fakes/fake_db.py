import json, itertools
class FakeDB:
    def __init__(s): s.users={}; s.vaults={}; s.items={}; s.clock=itertools.count(1)
    def ts(s): n=next(s.clock); return f"2026-12-11T16:{n//60:02d}:{n%60:02d}.{n:06d}+00:00"
    def handle(s,op,payload):
        p=json.loads(payload); uid=p.get('uid')
        if op=='otp': s.users.setdefault(p['email'],'u-'+str(len(s.users)+1)); return json.dumps({})
        if op=='verify':
            if p['token']!='123456': return json.dumps({'error':'bad'})
            return json.dumps({'user':{'id':s.users[p['email']],'email':p['email']}})
        if op=='rpc':
            if not uid: return json.dumps({'error':'auth'})
            s.vaults.pop(uid,None); s.items={k:v for k,v in s.items.items() if k[0]!=uid}
            s.users={e:u for e,u in s.users.items() if u!=uid}; return json.dumps({'data':None,'error':None})
        # q
        if not uid: return json.dumps({'data':None,'error':'not signed in'})
        t=p['table']; m=p['mode']
        if t=='vaults':
            if m=='select': return json.dumps({'data':s.vaults.get(uid),'error':None})
            if m=='insert':
                if uid in s.vaults: return json.dumps({'error':'exists'})
                r=dict(p['rows'][0]); assert r['user_id']==uid; s.vaults[uid]={k:r[k] for k in ('salt','check_iv','check_data')}; return json.dumps({'error':None})
            if m=='delete': s.vaults.pop(uid,None); return json.dumps({'error':None})
        if t=='items':
            if m=='upsert':
                for r in p['rows']:
                    assert r['user_id']==uid, 'RLS'
                    s.items[(uid,r['key'])]={**r,'updated_at':s.ts()}
                return json.dumps({'error':None})
            if m=='delete': s.items={k:v for k,v in s.items.items() if k[0]!=uid}; return json.dumps({'error':None})
            rows=[v for k,v in s.items.items() if k[0]==uid]
            for f,c,v in p['filters']:
                if f=='gt': rows=[r for r in rows if r[c]>v]
            rows.sort(key=lambda r:r['updated_at']); a,z=p['range'] or (0,10**9)
            rows=rows[a:z+1]; return json.dumps({'data':[{k:r[k] for k in ('key','iv','data','deleted','updated_at')} for r in rows],'error':None})
        return json.dumps({'error':'unknown'})
