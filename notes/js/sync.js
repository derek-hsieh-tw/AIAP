/* 作答同步(選用):Google 登入 + Cloud Firestore。
 * 沒登入時完全不載入 Google 的程式,作答只存在瀏覽器。
 * 雲端只有一份文件 users/{uid} = { log: { "時間|題目 id": 答案, "時間|clear": 清除記號 } },不存姓名與 Email。
 * 下面的設定值本來就是公開的;資料靠 Firestore 規則保護,只有規則裡指定的帳號能讀寫。 */
(() => {
  const CONFIG = {
    apiKey: "AIzaSyCFS2vHQKQjziO05ClOFYdsfclvm12d23Q",
    authDomain: "aiap-notes.firebaseapp.com",
    projectId: "aiap-notes",
    appId: "1:902421908945:web:9108d2d888b4dec544a4f0",
  };
  const SDK = "https://www.gstatic.com/firebasejs/13.5.1/firebase-";
  const FLAG = "aiap.sync.v1"; // 登入過才在開頁時自動載入
  const remember = on => { try { on ? localStorage.setItem(FLAG, "1") : localStorage.removeItem(FLAG); } catch { /* 下次再手動登入 */ } };
  const ERRORS = {
    "auth/popup-blocked": "瀏覽器擋住了登入視窗,請允許彈出視窗後再按一次。",
    "auth/unauthorized-domain": "這個網址不在 Firebase 的授權網域裡。",
    "auth/network-request-failed": "網路連不上,請稍後再試。",
  };

  let A, F, auth, db, app, loading, timer, busy = false, again = false;
  // status: off 還沒載入 / loading / out 沒登入 / syncing / ok / denied 沒有權限 / error
  const state = { status: "off", uid: "", message: "", time: 0 };
  const set = (status, message = "") => { Object.assign(state, { status, message }); app.onState(); };

  function load() {
    if (!/^https?:$/.test(location.protocol)) return set("error", "直接開啟檔案不能登入,請用網站網址。");
    if (loading) return loading;
    set("loading");
    return loading = Promise.all(["app", "auth", "firestore-lite"].map(n => import(`${SDK}${n}.js`))).then(([core, a, f]) => {
      A = a; F = f;
      const fb = core.initializeApp(CONFIG);
      auth = A.getAuth(fb); db = F.getFirestore(fb);
      A.onAuthStateChanged(auth, user => {
        state.uid = user ? user.uid : "";
        remember(!!user);
        user ? sync() : set("out");
      });
    }).catch(() => { loading = null; set("error", "載入登入功能失敗,請檢查網路後再試。"); });
  }

  /* 先讀雲端、和本機合併,再把雲端缺的補上去。失敗也沒關係:紀錄還在本機,下次會補傳 */
  async function sync() {
    const uid = state.uid;
    if (!uid) return;
    if (busy) { again = true; return; }
    busy = true; set("syncing");
    try {
      const ref = F.doc(db, "users", uid);
      const cloud = (await F.getDoc(ref)).data()?.log || {};
      if (state.uid !== uid) return;
      const local = app.merge(cloud);
      // 清除過:雲端還有更早的紀錄就整份換掉。同一瞬間別台剛上傳的不會不見,它下次同步會補傳
      const at = k => Number(k.split("|")[0]), cut = app.clearedAt(), old = k => cut > 0 && at(k) <= cut && k !== `${cut}|clear`; // 沒清除過就沒有舊紀錄
      const missing = Object.fromEntries(Object.entries(local).filter(([k]) => !Object.hasOwn(cloud, k)));
      if (Object.keys(cloud).some(old)) await F.setDoc(ref, { log: Object.fromEntries(Object.entries({ ...cloud, ...local }).filter(([k]) => !old(k))) });
      else if (Object.keys(missing).length) await F.setDoc(ref, { log: missing }, { merge: true });
      if (state.uid !== uid) return;
      state.time = Date.now(); set("ok");
    } catch (e) {
      if (state.uid === uid) e.code === "permission-denied" ? set("denied") : set("error", "這次沒有同步成功,紀錄仍在這台裝置,之後會自動補傳。");
    } finally {
      busy = false;
      if (again) { again = false; sync(); }
    }
  }
  const later = () => { if (state.uid) { clearTimeout(timer); timer = setTimeout(sync, 800); } };

  window.AIAP_SYNC = {
    state, load, sync, later,
    start(hooks) {
      app = hooks;
      let used = false;
      try { used = localStorage.getItem(FLAG) === "1"; } catch { /* 當作沒登入過 */ }
      if (used) load();
      addEventListener("online", sync);
      document.addEventListener("visibilitychange", () => { if (!document.hidden) sync(); });
    },
    // 一定要直接在點擊事件裡呼叫,否則彈出視窗會被瀏覽器擋掉
    login() {
      const g = new A.GoogleAuthProvider();
      g.setCustomParameters({ prompt: "select_account" });
      return A.signInWithPopup(auth, g).catch(e => {
        if (!/popup-closed|cancelled-popup/.test(e.code)) set("out", ERRORS[e.code] || `登入失敗(${e.code})。`);
      });
    },
    logout: () => A.signOut(auth),
  };
})();
