/* 情境圖解。節點有兩種:
 *   { ask, branches: [{ label, node }] }                判斷
 *   { result, tone, why, fix, questions: [題目 id] }    結論(tone: bad | warn)
 */
window.AIAP_MAPS = {
  "model-diagnosis": {
    title: "模型表現不好,怎麼辦?",
    goal: "從訓練、驗證到上線,一關一關問,看問題卡在哪一關。",
    root: {
      ask: "在訓練資料上,表現好嗎?",
      branches: [
        { label: "不好", node: {
          result: "欠擬合,或訓練不起來", tone: "warn",
          why: "連看過的資料都學不會。",
          fix: "換更有能力的模型、補更好的特徵、調整學習率;網路很深時考慮殘差連接(ResNet)。",
          questions: ["1-3-17"],
        } },
        { label: "好", node: {
          ask: "在驗證資料上,也好嗎?",
          branches: [
            { label: "明顯變差", node: {
              result: "過擬合", tone: "bad",
              why: "把訓練資料背起來了,換一批就不會。",
              fix: "正則化、Dropout、早停、降低模型複雜度、增加資料。",
              questions: ["1-3-48", "1-3-13", "2-3-29"],
            } },
            { label: "也好", node: {
              ask: "這個分數可信嗎?",
              branches: [
                { label: "驗證資料被偷看過", node: {
                  result: "資料洩漏", tone: "bad",
                  why: "切分前就 fit,或拿測試集反覆調參,分數會虛高。",
                  fix: "先切分,前處理放進 Pipeline;測試集只在最後用一次。",
                  questions: ["1-3-44", "2-3-46", "2-3-18", "2-1-38"],
                } },
                { label: "只看準確率,但資料不平衡", node: {
                  result: "選錯指標", tone: "warn",
                  why: "全部猜多數類別,準確率也很高。",
                  fix: "改看 Precision、Recall、F1。",
                  questions: ["2-3-25", "1-3-12"],
                } },
                { label: "可信,但上線後慢慢變差", node: {
                  ask: "輸入資料的分布變了嗎?",
                  branches: [
                    { label: "變了", node: {
                      result: "資料漂移", tone: "warn",
                      why: "來的資料和訓練時長得不一樣。",
                      fix: "監控特徵分布,用新資料重新訓練。",
                      questions: [],
                    } },
                    { label: "沒變,但代表的意義變了", node: {
                      result: "概念漂移", tone: "warn",
                      why: "同樣的特徵,對應的答案不同了。",
                      fix: "取得新標籤、監控實際成效、用近期資料重新訓練。",
                      questions: ["1-1-48"],
                    } },
                  ],
                } },
              ],
            } },
          ],
        } },
      ],
    },
  },
  "which-metric": {
    title: "該看哪個指標?",
    goal: "先看要預測什麼,再看哪一種錯比較嚴重。",
    root: { ask: "要預測的是數字,還是類別?", branches: [
      { label: "數字", node: { ask: "要特別在意大誤差嗎?", branches: [
        { label: "要", node: { result: "MSE 或 RMSE", tone: "warn", why: "誤差平方後,大誤差會被放大。", fix: "注意少數離群值會主導結果,整體沒變時也要分群看。", questions: ["1-3-2", "1-1-42"] } },
        { label: "不要,或各組規模差很多", node: { result: "MAE,或 WAPE 等相對誤差", tone: "warn", why: "規模不同時,直接比誤差大小不公平。", fix: "比較不同規模的模型,用相對誤差搭配 R²。", questions: ["2-3-26"] } },
      ] } },
      { label: "類別", node: { ask: "各類別的數量差很多嗎?", branches: [
        { label: "差不多", node: { result: "準確率可以參考", tone: "warn", why: "每一類分量相近,準確率不會被某一類主導。", fix: "仍建議一起看混淆矩陣。", questions: ["1-1-9"] } },
        { label: "差很多", node: { ask: "哪一種錯比較嚴重?", branches: [
          { label: "漏抓", node: { result: "召回率", tone: "bad", why: "例如漏診、漏掉裂縫。", fix: "可以降低判定門檻,用驗證集選門檻,再用測試集確認。", questions: ["1-3-12", "2-3-33"] } },
          { label: "誤抓", node: { result: "精確率", tone: "bad", why: "例如誤凍結正常帳戶。", fix: "可以提高判定門檻。", questions: ["1-3-32"] } },
          { label: "兩種都在意", node: { result: "F1", tone: "warn", why: "其中一個很差,F1 就會被拉低。", fix: "如果知道每種錯要花多少錢,直接算總成本更好。", questions: ["2-3-25", "2-3-28"] } },
        ] } },
      ] } },
    ] },
  },
  "llm-fix": {
    title: "LLM 回答不好,怎麼辦?",
    goal: "先分清楚是不知道、找不到,還是說不好。",
    root: { ask: "回答錯在哪裡?", branches: [
      { label: "內容錯誤或過時", node: { ask: "有接 RAG 嗎?", branches: [
        { label: "沒有", node: { result: "加入 RAG", tone: "warn", why: "模型不知道你的文件或最新資訊。", fix: "把文件切分、建立索引,回答前先檢索。", questions: ["2-1-43"] } },
        { label: "有", node: { ask: "找回的段落有答案嗎?", branches: [
          { label: "沒有,問的是編號或專有名詞", node: { result: "加入關鍵字檢索", tone: "bad", why: "向量搜尋不擅長分辨很像的編號。", fix: "混合搜尋:向量 + 關鍵字,再合併排序。", questions: ["2-1-8", "1-3-22"] } },
          { label: "沒有,說法和文件不同", node: { result: "微調嵌入模型", tone: "bad", why: "口語和條款用詞對不起來。", fix: "用口語問句和對應條款的配對資料訓練。", questions: ["2-1-11"] } },
          { label: "有", node: { result: "修生成", tone: "warn", why: "資料找對了,是回答時出錯。", fix: "調整提示,要求依段落回答並附上來源。", questions: ["2-1-43"] } },
        ] } },
      ] } },
      { label: "內容對,但語氣或長度不好", node: { ask: "專家能寫出一致的範本嗎?", branches: [
        { label: "可以", node: { result: "監督式微調", tone: "warn", why: "有一致的標準答案可以學。", fix: "記憶體不夠時用 LoRA 或 QLoRA。", questions: ["2-3-34"] } },
        { label: "寫不一致,但都選得出比較好的", node: { result: "DPO 偏好對齊", tone: "warn", why: "選比較好的,比寫範本容易一致。", fix: "注意較好的回答是否都比較長,否則模型只會學到寫長一點。", questions: ["2-1-13", "2-3-21"] } },
      ] } },
      { label: "計算常出錯", node: { result: "交給程式計算", tone: "bad", why: "語言模型是在預測文字,不是計算機。", fix: "寫成工具或腳本,讓 Agent 呼叫。", questions: ["2-1-12"] } },
    ] },
  },
  "too-slow": {
    title: "模型太慢或太大,怎麼辦?",
    goal: "先找出卡在哪裡,再選方法。",
    root: { ask: "問題發生在訓練,還是使用時?", branches: [
      { label: "訓練時記憶體不夠", node: { ask: "是在微調大型語言模型嗎?", branches: [
        { label: "是", node: { result: "LoRA 或 QLoRA", tone: "warn", why: "只訓練小小的外掛。QLoRA 再把原模型壓成 4-bit。", fix: "連載入模型都不夠時,選 QLoRA。", questions: ["2-3-34", "1-3-35"] } },
        { label: "不是,是批次放不下", node: { result: "梯度累積", tone: "warn", why: "分幾次算梯度,累積後再更新一次。", fix: "每次的 loss 要先除以累積次數。", questions: ["2-3-44"] } },
      ] } },
      { label: "使用時太慢", node: { ask: "GPU 已經滿載了嗎?", branches: [
        { label: "沒有,還有閒置", node: { result: "調整批次與排程", tone: "warn", why: "不是算不動,是沒有把工作排滿。", fix: "加大批次或使用動態批次。", questions: ["1-1-41"] } },
        { label: "滿載,或設備很小", node: { result: "壓縮模型", tone: "bad", why: "運算量超過設備能力。", fix: "先試量化;剪枝要選結構化,才會真的變快。", questions: ["1-1-40", "1-3-21", "2-1-46"] } },
      ] } },
      { label: "LLM 費用太高", node: { ask: "很多問題意思相同嗎?", branches: [
        { label: "相同", node: { result: "語意快取", tone: "warn", why: "意思一樣的問題直接用上次的答案。", fix: "資料更新時要清掉舊快取。", questions: ["2-1-45"] } },
        { label: "難易差很多", node: { result: "依難度分流", tone: "warn", why: "簡單問題不需要用大模型。", fix: "簡單的給小模型,複雜的才給大模型。", questions: ["2-1-21"] } },
      ] } },
    ] },
  },
  "safe-launch": {
    title: "模型怎麼安全上線?",
    goal: "看你想確認什麼,以及能接受多少人受影響。",
    root: { ask: "需要看到使用者的真實反應嗎?", branches: [
      { label: "不用,先確認穩不穩", node: { result: "影子部署", tone: "warn", why: "新模型跟著跑,但結果不會影響使用者。", fix: "技術指標穩定後,再進入小量放行,不要直接全面取代。", questions: ["2-1-23"] } },
      { label: "要", node: { ask: "主要目的是什麼?", branches: [
        { label: "小量放行,控制風險", node: { result: "金絲雀部署", tone: "warn", why: "先給 1~5% 的使用者。", fix: "出現問題先停止擴大,修好再繼續。", questions: ["1-1-43", "1-1-47"] } },
        { label: "比較新舊模型的效益", node: { result: "Champion-Challenger 或 A/B 測試", tone: "warn", why: "同時比較,才知道差異來自模型。", fix: "隨機分組,其他條件保持相同。", questions: ["2-1-23", "2-1-20"] } },
      ] } },
      { label: "已經上線,但出問題", node: { ask: "是哪一種問題?", branches: [
        { label: "不知道線上是哪一版", node: { result: "模型登錄庫 + 固定版本", tone: "bad", why: "檔名和 latest 標籤都不可靠。", fix: "記錄來源與階段,部署使用唯一版本或 digest。", questions: ["2-1-44", "2-1-48"] } },
        { label: "外部服務拖垮系統", node: { result: "斷路器", tone: "bad", why: "一直等待會讓請求堆積。", fix: "偵測到異常就暫停呼叫,改用替代回應。", questions: ["1-1-45"] } },
        { label: "逾時的案件被放行", node: { result: "改成預設安全", tone: "bad", why: "沒有結果不等於正常。", fix: "逾時就暫緩,轉給人工處理。", questions: ["2-1-47"] } },
      ] } },
    ] },
  },
  "data-problem": {
    title: "資料有問題,怎麼處理?",
    goal: "先認出是哪一種問題。處理方法用錯,可能更糟。",
    root: { ask: "看到的是哪一種狀況?", branches: [
      { label: "有缺值", node: { ask: "沒填,和數值本身有關嗎?", branches: [
        { label: "有關(例如收入越高越不填)", node: { result: "加缺失指標,並校正補值", tone: "bad", why: "直接用其他人來猜,會猜得太低。", fix: "新增「是否填寫」欄位,再依追訪結果校正。", questions: ["2-1-39"] } },
        { label: "無關", node: { result: "補值,或用能處理缺值的模型", tone: "warn", why: "缺得很隨機,影響較小。", fix: "LightGBM 等樹模型可以直接處理缺值。", questions: ["2-3-22"] } },
      ] } },
      { label: "有極端值", node: { ask: "是錯誤,還是真的?", branches: [
        { label: "錯誤(例如 999°C)", node: { result: "刪除或補中位數", tone: "bad", why: "平均數會被錯誤值拉歪。", fix: "先確認不可能發生,再處理。", questions: ["1-1-38"] } },
        { label: "真的(例如豪宅)", node: { result: "依需求選損失函數", tone: "warn", why: "真實的極端值有意義,不能隨便刪。", fix: "在意就用 MSE,不想被影響就用 MAE 或 Huber。", questions: ["1-3-2"] } },
      ] } },
      { label: "某一類太少", node: { result: "只在訓練集做過採樣", tone: "warn", why: "測試集要保持真實比例。", fix: "先分層切分,再對訓練集做 SMOTE。", questions: ["1-1-37", "2-3-19"] } },
      { label: "格式不一致", node: { result: "先建立資料字典", tone: "warn", why: "M、男、1 其實是同一件事。", fix: "統一規則,轉換後再驗證。", questions: ["2-1-33"] } },
      { label: "標註不一致", node: { result: "統一準則、校準、仲裁", tone: "warn", why: "標準不同,多數決也不可靠。", fix: "監控一致性,分歧大的交給資深專家。", questions: ["2-1-25"] } },
    ] },
  },
  "vision-choice": {
    title: "影像任務怎麼選?",
    goal: "看你需要的答案有多細。",
    root: { ask: "需要知道東西在圖中的位置嗎?", branches: [
      { label: "不用", node: { ask: "要做什麼?", branches: [
        { label: "判斷是哪一類", node: { result: "影像分類", tone: "warn", why: "整張圖給標籤。", fix: "圖片少就用遷移學習;一張圖有多個標籤就用 sigmoid。", questions: ["1-1-36", "2-1-42"] } },
        { label: "找相似的圖", node: { result: "影像嵌入 + 向量檢索", tone: "warn", why: "分類不能排出相似程度。", fix: "用文字找圖時,選 CLIP。", questions: ["2-1-34", "2-1-18"] } },
        { label: "描述圖片或回答問題", node: { result: "BLIP 這類圖文生成模型", tone: "warn", why: "需要產生文字。", fix: "CLIP 只能比對,不會寫描述。", questions: ["2-1-18"] } },
      ] } },
      { label: "要", node: { ask: "需要準確的輪廓嗎?", branches: [
        { label: "不用,框起來就好", node: { result: "物件偵測", tone: "warn", why: "用方框標出位置和類別。", fix: "圖太大時,重疊切塊後再合併去重。", questions: ["1-1-10", "2-1-6"] } },
        { label: "要,而且每一個要分開", node: { result: "實例分割", tone: "warn", why: "可以計數,也可以量面積。", fix: "語義分割會把相連的同類物體黏在一起。", questions: ["2-1-5"] } },
        { label: "要,道路這類背景也要標", node: { result: "全景分割", tone: "warn", why: "每個像素都有類別,同類的也會分開。", fix: "等於語義分割加實例分割,標註成本最高。", questions: ["114-1-34"] } },
      ] } },
    ] },
  },
  "responsible-choice": {
    title: "法規、隱私與公平性怎麼選?",
    goal: "這類題目的答案,通常藏在情境的限制裡。",
    root: { ask: "主要的要求是什麼?", branches: [
      { label: "資料不能外流", node: { ask: "要在外部做什麼?", branches: [
        { label: "一起訓練模型", node: { result: "聯邦學習", tone: "warn", why: "資料留在原地,只傳模型更新。", fix: "可再搭配差分隱私。", questions: ["1-1-46"] } },
        { label: "讓雲端直接處理加密資料", node: { result: "同態加密", tone: "warn", why: "不解密也能運算。", fix: "代價是運算很慢。", questions: ["1-3-36"] } },
        { label: "送出資料,結果要能對回本人", node: { result: "假名化", tone: "warn", why: "外部只看到代碼。", fix: "對照表只留在內部。", questions: ["2-1-27"] } },
      ] } },
      { label: "要說明理由", node: { ask: "是影像,還是表格?", branches: [
        { label: "CNN 影像,而且要快", node: { result: "Grad-CAM", tone: "warn", why: "算一次就能產生熱力圖。", fix: "LIME 需要重複預測很多次,比較慢。", questions: ["1-1-29"] } },
        { label: "表格,而且要解釋單筆", node: { result: "SHAP", tone: "warn", why: "列出每個特徵的影響。", fix: "整體特徵重要性不能解釋單一個案。", questions: ["1-3-37", "1-1-28"] } },
      ] } },
      { label: "不能歧視", node: { ask: "上線時可以使用性別等欄位嗎?", branches: [
        { label: "不行", node: { result: "訓練時加入公平性懲罰", tone: "warn", why: "推論時就不需要知道性別。", fix: "評估時仍要分組比較結果。", questions: ["1-3-39", "2-1-30"] } },
        { label: "還在評估有沒有偏誤", node: { result: "分組比較指標", tone: "warn", why: "拿掉敏感欄位,不代表沒有偏誤。", fix: "樣本少時要看信賴區間。", questions: ["1-3-38", "2-3-37", "2-3-38"] } },
      ] } },
      { label: "防止攻擊", node: { ask: "攻擊從哪裡來?", branches: [
        { label: "外部文件或郵件藏指令", node: { result: "高風險動作由人確認", tone: "bad", why: "這是間接提示注入,模型無法可靠分辨。", fix: "讀過外部內容後,寄送前一定要確認。", questions: ["2-1-28"] } },
        { label: "下載的模型檔", node: { result: "safetensors + 驗證雜湊", tone: "bad", why: ".pkl 載入時可以執行程式碼。", fix: "只用可信來源。", questions: ["2-1-26"] } },
        { label: "刻意設計的圖案", node: { result: "對抗訓練", tone: "bad", why: "多拍一般照片擋不住刻意設計的干擾。", fix: "用全新產生的圖樣驗證。", questions: ["2-1-29"] } },
      ] } },
    ] },
  },
};
