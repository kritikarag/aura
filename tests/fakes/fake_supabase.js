// Fake Supabase client for tests: same calls Aura uses, backed by a shared Python store.
(()=>{let session=null;const subs=[];
const call=(op,p)=>window.__db(op,JSON.stringify({...p,uid:session&&session.user.id})).then(r=>JSON.parse(r));
function q(table){const st={table,filters:[],range:null,order:null,mode:"select"};
  const b={select(c){return b},gt(c,v){st.filters.push(["gt",c,v]);return b},eq(c,v){st.filters.push(["eq",c,v]);return b},
    order(c){st.order=c;return b},range(a,z){st.range=[a,z];return b},
    maybeSingle(){st.single=true;return b},delete(){st.mode="delete";return b},
    insert(row){st.mode="insert";st.rows=[row];return b},upsert(rows){st.mode="upsert";st.rows=rows;return b},
    then(res,rej){return call("q",st).then(res,rej)}};return b}
window.__AURA_SB={from:q,rpc:(n)=>call("rpc",{name:n}),
 auth:{getSession:async()=>({data:{session}}),onAuthStateChange(cb){subs.push(cb);return {data:{subscription:{unsubscribe(){}}}}},
  signInWithOtp:async({email})=>{await call("otp",{email});return {error:null}},
  verifyOtp:async({email,token})=>{const r=await call("verify",{email,token});if(r.error)return {data:{},error:r.error};session={user:r.user};localStorage.setItem("fake-session",JSON.stringify(session));subs.forEach(f=>f("SIGNED_IN",session));return {data:{user:r.user,session},error:null}},
  signOut:async()=>{session=null;localStorage.removeItem("fake-session");subs.forEach(f=>f("SIGNED_OUT",null));return {error:null}},
  signInWithOAuth:async()=>({error:null})}};
try{session=JSON.parse(localStorage.getItem("fake-session"))}catch(e){}
})();
