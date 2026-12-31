/* 程式碼逐行拆解。lines[]: { code, note?, shape?, del? }
 *   note 這行在做什麼;shape 資料形狀;del 刪掉或換掉會怎樣
 */
window.AIAP_CODES = {
  "train-loop": {
    title: "PyTorch 訓練迴圈",
    goal: "看懂五個步驟的順序,以及少了任何一步會怎樣。",
    questions: ["2-3-41", "2-3-42", "2-3-43", "2-3-44", "1-3-50"],
    blocks: [
      {
        label: "1. 準備資料與模型",
        lines: [
          { code: "X = torch.randn(64, 8)", note: "隨機產生輸入:64 筆資料,每筆 8 個特徵。", shape: "X: (64, 8)" },
          { code: "y = torch.randint(0, 3, (64,))", note: "每筆一個標籤,值是 0、1 或 2。上限 3 不包含在內。", shape: "y: (64,)" },
          { code: "model = nn.Sequential(", note: "把每一層依序接起來。" },
          { code: "    nn.Linear(8, 16),", note: "8 個特徵轉成 16 個。第一個數字必須等於輸入的特徵數。", shape: "(64, 8) → (64, 16)", del: "把 8 改成別的數字,形狀對不上,會直接報錯。" },
          { code: "    nn.ReLU(),", note: "負數變 0,正數不變,讓模型能學非線性關係。", shape: "(64, 16) 不變", del: "兩層 Linear 直接相連,效果等同一層線性模型。" },
          { code: "    nn.Linear(16, 3)", note: "輸出 3 個分數,因為有 3 個類別。", shape: "(64, 16) → (64, 3)" },
          { code: ")" },
          { code: "criterion = nn.CrossEntropyLoss()", note: "多分類的損失函數,內部已經包含 softmax。", del: "如果在模型最後又加一層 Softmax,等於做了兩次,會拖累訓練。" },
          { code: "optimizer = torch.optim.SGD(model.parameters(), lr=0.1)", note: "負責更新權重。lr 是學習率,也就是每一步走多大。" },
        ],
      },
      {
        label: "2. 訓練迴圈(最常考)",
        lines: [
          { code: "for epoch in range(20):", note: "epoch = 把整份資料學一遍,這裡學 20 遍。64 筆一次全放進去,所以每個 epoch 剛好更新 1 次。" },
          { code: "    optimizer.zero_grad()", note: "① 清掉上一次更新留下的梯度。", del: "梯度會一直累加,不會報錯,但更新會失真。" },
          { code: "    logits = model(X)", note: "② 前向傳播,算出每一類的分數。logits 是還沒轉成機率的原始分數。", shape: "logits: (64, 3)" },
          { code: "    loss = criterion(logits, y)", note: "③ 比較預測和答案,得到一個「錯多少」的數字。", shape: "loss: 單一數值" },
          { code: "    loss.backward()", note: "④ 反向傳播,算出每個權重該往哪調。這時還沒有更新。", del: "沒有梯度可用,權重不會更新,模型學不到東西。" },
          { code: "    optimizer.step()", note: "⑤ 依梯度真正更新權重。", del: "梯度算了卻沒用上,權重同樣不會變。" },
        ],
      },
    ],
    think: {
      q: "如果把 loss.backward() 和 optimizer.step() 對調,會怎樣?",
      a: "照這段程式的順序,每次更新一開始就把梯度清掉,step() 執行時沒有梯度可用,等到 backward() 算出來,下一次又被清掉。所以權重不會更新,而且程式不會報錯。",
    },
  },
  "accumulate": {
    title: "梯度累積、裁剪與學習率排程",
    goal: "記憶體只放得下 16 筆,怎麼做到和 64 筆一樣的更新。",
    questions: ["2-3-44", "2-3-45", "1-3-50"],
    blocks: [
      { label: "1. 梯度累積", lines: [
        { code: "optimizer.zero_grad()", note: "開始前先清空一次。" },
        { code: "for idx, (x, y) in enumerate(train_loader):", note: "每批 16 筆。idx 從 0 開始。" },
        { code: "    loss = criterion(model(x), y) / 4", note: "先除以累積次數,4 次加起來才等於 64 筆的平均。", del: "累積出來的梯度會變成 4 倍。" },
        { code: "    loss.backward()", note: "每一批都算梯度,並加到之前的梯度上。" },
        { code: "    if (idx + 1) % 4 == 0:", note: "每 4 批才進來一次。加 1 是因為 idx 從 0 開始。" },
        { code: "        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)", note: "可選。梯度太大時縮小,要在 backward 之後、step 之前。", del: "發生梯度爆炸時,損失可能變成 NaN。" },
        { code: "        optimizer.step()", note: "用累積好的梯度更新一次。" },
        { code: "        scheduler.step()", note: "每更新一次參數,學習率就調整一次。" },
        { code: "        optimizer.zero_grad()", note: "更新完才清空,準備下一組。", del: "放到 if 外面,每批都清空,就累積不起來。" },
      ] },
      { label: "2. 排程器的總步數", lines: [
        { code: "total_steps = len(train_loader) // 4 * num_epochs", note: "算的是更新幾次,不是有幾批。每 4 批更新一次,所以要除以 4。", del: "忘記除以 4,訓練結束時學習率還沒降到 0。" },
      ] },
    ],
    think: { q: "train_loader 有 400 批,訓練 3 個 epoch,每 4 批更新一次。total_steps 是多少?", a: "400 ÷ 4 = 100,每個 epoch 更新 100 次;乘上 3 個 epoch,共 300 次。" },
  },
  "pipeline-cv": {
    title: "sklearn Pipeline 與交叉驗證",
    goal: "看懂資料洩漏會藏在哪一行。",
    questions: ["2-3-46", "1-3-44", "1-3-45"],
    blocks: [
      { label: "1. 有洩漏的寫法", lines: [
        { code: "X, y = load_wine(return_X_y=True)", note: "載入資料。", shape: "X: (178, 13)" },
        { code: "scaler = StandardScaler()", note: "把每個特徵調成平均 0、標準差 1。" },
        { code: "X_scaled = scaler.fit_transform(X)", note: "問題在這行。它用全部資料算平均值,包含之後要當考題的資料。" },
        { code: "pipe = Pipeline([('pca', PCA(n_components=5)), ('svm', SVC())])", note: "PCA 和 SVM 在 Pipeline 裡,這兩步沒有問題。" },
        { code: "scores = cross_val_score(pipe, X_scaled, y, cv=5)", note: "切分得太晚了,標準化時已經看過全部資料。" },
      ] },
      { label: "2. 正確的寫法", lines: [
        { code: "pipe = Pipeline([", note: "把所有會學習資料的步驟都放進來。" },
        { code: "    ('scaler', StandardScaler()),", note: "移進 Pipeline。每一折只用訓練部分計算平均值。" },
        { code: "    ('pca', PCA(n_components=5)),", note: "13 個特徵變成 5 個。", shape: "(n, 13) → (n, 5)" },
        { code: "    ('svm', SVC(kernel='rbf')),", note: "最後一步是分類器。" },
        { code: "])" },
        { code: "scores = cross_val_score(pipe, X, y, cv=5)", note: "傳入原始的 X。分類器搭配 cv=5 時,會自動保持各類別的比例。", del: "改成 KFold(n_splits=5) 就不保證比例。" },
      ] },
    ],
    think: { q: "標準化沒有用到答案 y,為什麼還算洩漏?", a: "因為它用了考題的 X 來計算平均值和標準差。沒看到答案,但已經看過考卷。實際影響可能不大,但估計出來的分數就不夠乾淨。" },
  },
  "grid-search": {
    title: "GridSearchCV 與保留測試集",
    goal: "分清楚哪個分數用來選模型,哪個分數才能寫進報告。",
    questions: ["2-3-47", "2-3-48", "1-3-34", "2-1-38"],
    blocks: [
      { label: "1. 先切出測試集", lines: [
        { code: "X_tr, X_te, y_tr, y_te = train_test_split(", note: "先切,再做其他事。" },
        { code: "    X, y, stratify=y, random_state=42)", note: "stratify=y 保持類別比例;random_state 讓結果可以重現。" },
      ] },
      { label: "2. 在訓練集上找參數", lines: [
        { code: "param_grid = {'svm__C': [0.1, 1, 10],", note: "兩個底線:前面是 Pipeline 的步驟名稱,後面是參數名稱。", del: "只寫 C 會報錯,因為 Pipeline 找不到這個參數。" },
        { code: "              'svm__gamma': [0.01, 0.1, 1]}", note: "3 × 3 = 9 種組合。" },
        { code: "grid = GridSearchCV(pipe, param_grid, cv=5)", note: "每種組合訓練 5 次,共 45 次。預設最後會再用全部訓練資料訓練 1 次。" },
        { code: "grid.fit(X_tr, y_tr)", note: "只用訓練集。" },
        { code: "print(grid.best_score_)", note: "最佳組合的驗證分數。因為是挑出來的最高分,通常偏樂觀。" },
      ] },
      { label: "3. 測試集只用一次", lines: [
        { code: "print(grid.score(X_te, y_te))", note: "這個分數才適合寫進報告。", del: "看了這個分數又回去調參數,測試集就失去意義。" },
      ] },
    ],
    think: { q: "資料太少,捨不得切出測試集,怎麼辦?", a: "可以用巢狀交叉驗證:內層選參數,外層評估。每一筆資料都會當過考題,但選參數時不會看到外層的考題。" },
  },
  "keras-cnn": {
    title: "Keras CNN 與張量形狀",
    goal: "跟著形狀走一遍,就能回答大部分 CNN 程式題。",
    questions: ["1-3-46", "1-3-47", "1-3-48", "1-3-40", "1-1-32"],
    blocks: [
      { label: "1. 資料處理", lines: [
        { code: "x_train = x_train / 255.0", note: "把 0~255 縮到 0~1。這不是 z-score 標準化。", shape: "(50000, 32, 32, 3) 不變" },
        { code: "y_train = to_categorical(y_train, 10)", note: "把 6 變成第 6 格是 1、其他是 0 的 One-Hot。", shape: "(50000, 1) → (50000, 10)" },
      ] },
      { label: "2. 模型(形狀省略批次維度)", lines: [
        { code: "layers.Input(shape=(32, 32, 3)),", note: "只說明輸入形狀,不會處理資料。", shape: "(32, 32, 3)" },
        { code: "layers.Conv2D(32, (3, 3), padding='same', activation='relu'),", note: "32 個濾鏡,所以輸出 32 個通道。same 讓長寬不變。", shape: "→ (32, 32, 32)", del: "不寫 padding='same',長寬會變成 30 × 30。" },
        { code: "layers.BatchNormalization(),", note: "讓中間的數值保持穩定,訓練比較順。", shape: "不變" },
        { code: "layers.MaxPooling2D((2, 2)),", note: "長寬減半,通道數不變。", shape: "→ (16, 16, 32)" },
        { code: "layers.Dropout(0.25),", note: "訓練時隨機把 25% 的輸出設成 0,減少過擬合。", shape: "不變" },
        { code: "layers.Flatten(),", note: "把立體的特徵攤成一排。", shape: "16 × 16 × 32 = (8192,)" },
        { code: "layers.Dense(10, activation='softmax')", note: "10 個類別的機率,總和是 1。", shape: "→ (10,)" },
      ] },
      { label: "3. 設定訓練", lines: [
        { code: "model.compile(optimizer='adam',", note: "選擇優化器。" },
        { code: "              loss='categorical_crossentropy')", note: "One-Hot 標籤用這個。", del: "標籤是整數時,要改用 sparse_categorical_crossentropy。" },
      ] },
    ],
    think: { q: "第一層 Conv2D 有幾個參數?", a: "每個濾鏡有 3 × 3 × 3 = 27 個權重,加 1 個偏差值,共 28 個;32 個濾鏡就是 28 × 32 = 896 個。" },
  },
  "transfer": {
    title: "遷移學習:凍結與微調",
    goal: "分清楚哪些層會更新、哪些不會。",
    questions: ["1-3-42", "1-3-43", "2-1-32", "2-3-31"],
    blocks: [
      { label: "1. 特徵萃取:只訓練最後一層", lines: [
        { code: "model = torchvision.models.resnet50(pretrained=True)", note: "載入在 ImageNet 上訓練好的模型。" },
        { code: "for param in model.parameters():", note: "走過每一個參數。" },
        { code: "    param.requires_grad = False", note: "凍結:不計算梯度,也就不會更新。", del: "所有層都會計算梯度,更耗記憶體。" },
        { code: "model.fc = nn.Linear(2048, 2)", note: "換成自己的 2 類分類層。新建立的層預設會更新。", shape: "(n, 2048) → (n, 2)", del: "原本的層會輸出 ImageNet 的 1000 類。" },
        { code: "optimizer = torch.optim.Adam(model.fc.parameters(), lr=1e-4)", note: "只把新的分類層交給優化器。" },
      ] },
      { label: "2. 微調:再打開後段的層", lines: [
        { code: "for param in model.layer4.parameters():", note: "layer4 是 ResNet 的後段,特徵比較專門。" },
        { code: "    param.requires_grad = True", note: "解凍,讓它可以更新。" },
        { code: "optimizer = torch.optim.Adam([", note: "重新建立優化器,把解凍的層也加進來。", del: "優化器不知道這些參數,就算解凍也不會更新。" },
        { code: "    {'params': model.layer4.parameters(), 'lr': 1e-5},", note: "已經學好的層用更小的學習率,避免被破壞。" },
        { code: "    {'params': model.fc.parameters(), 'lr': 1e-4}])", note: "新的層從頭學,學習率可以大一點。" },
      ] },
    ],
    think: { q: "如果先換掉 model.fc,再執行凍結的迴圈,會怎樣?", a: "新的分類層也會被凍結,沒有任何參數可以更新。所以要先凍結,再換上新的層。" },
  },
  "lasso-ridge": {
    title: "Lasso、Ridge 與取出特徵",
    goal: "看懂係數是 0 代表什麼,以及怎麼找出有用的特徵。",
    questions: ["2-3-49", "2-3-50", "1-3-33", "2-3-11"],
    blocks: [
      { label: "1. 產生模擬資料", lines: [
        { code: "X, y = make_regression(n_samples=200, n_features=10,", note: "200 筆資料、10 個特徵。", shape: "X: (200, 10)" },
        { code: "                       n_informative=3, noise=15, random_state=42)", note: "只有 3 個特徵真的有影響,另外 7 個沒有用。" },
      ] },
      { label: "2. 訓練兩種模型", lines: [
        { code: "lasso_pipe = make_pipeline(StandardScaler(), Lasso(alpha=1.0))", note: "L1。alpha 越大,越多係數變成 0。", del: "不做標準化,單位不同的特徵會被不公平地懲罰。" },
        { code: "ridge_pipe = make_pipeline(StandardScaler(), Ridge(alpha=1.0))", note: "L2。係數會縮小,但通常不會剛好等於 0。" },
        { code: "lasso_pipe.fit(X_tr, y_tr)", note: "訓練 Lasso。Ridge 也是同樣寫法。" },
      ] },
      { label: "3. 看係數", lines: [
        { code: "coef = lasso_pipe[-1].coef_", note: "[-1] 取出 Pipeline 的最後一步,也就是 Lasso。", shape: "coef: (10,)" },
        { code: "z_lasso = np.sum(coef == 0)", note: "數一數有幾個係數是 0。Lasso 大於 0,Ridge 則是 0。" },
        { code: "np.where(coef != 0)[0]", note: "取出有用特徵的位置(索引)。", del: "寫成 coef > 0 會漏掉負的係數;寫成 coef[coef != 0] 拿到的是數值,不是位置。" },
      ] },
    ],
    think: { q: "係數是 -30,代表這個特徵沒用嗎?", a: "不是。負號代表方向相反:特徵變大,預測值變小。例如屋齡越高,房價越低。係數剛好是 0 才代表沒有使用。" },
  },
};
