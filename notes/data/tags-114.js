/* 114 年第二次考題,對應到基礎觀念、看圖判讀、程式碼、情境圖解、演進路線的哪裡。q(1, 7, 10) = 第一科第 7、10 題 */
(() => {
  const q = (s, ...n) => n.map(i => `114-${s}-${i}`);
  const add = (list, ids) => ids.forEach(id => list.includes(id) || list.push(id));
  for (const [k, ids] of Object.entries({
    leakage: [...q(1, 14, 41), ...q(3, 1, 29, 34, 47)],
    metrics: [...q(1, 7, 10), ...q(3, 16, 19, 30)],
    drift: q(1, 22, 32, 42, 46),
    rag: q(1, 17),
    training: [...q(1, 18, 20, 37), ...q(3, 3, 12, 17, 27, 39)],
    loss: [...q(1, 8, 47), ...q(3, 38, 49)],
    vision: [...q(1, 7, 34), ...q(3, 5, 6, 42, 43, 44)],
    transformer: [...q(1, 1, 2, 3, 4, 5, 6, 16, 33), ...q(3, 7, 21)],
    finetune: [...q(1, 19), ...q(3, 45)],
    deploy: q(1, 13, 15, 23, 29, 31),
    responsible: [...q(1, 24, 25, 30, 49), ...q(3, 13, 14, 28, 36, 37)],
    classic: [...q(1, 11, 12, 26, 39, 45, 48), ...q(3, 4, 8, 15, 18, 22, 24, 25, 35, 46)],
    multimodal: q(1, 21, 35, 38, 40, 44, 50),
    dataprep: [...q(1, 9, 27, 28), ...q(3, 9, 20, 48)],
    planning: [...q(1, 23), ...q(3, 10)],
    overfit: [...q(1, 14, 36), ...q(3, 2, 11, 26, 31, 32, 50)],
    methods: [...q(1, 43), ...q(3, 23, 33, 40, 41)],
  })) add(AIAP_BASICS[k].questions, ids);

  const charts = Object.values(AIAP_CHARTS).flatMap(g => g.charts);
  for (const [name, ids] of Object.entries({
    "損失曲線 Loss Curve": q(3, 12, 31, 50), "驗證曲線(調參數)Validation Curve": q(1, 36),
    "混淆矩陣 Confusion Matrix": [...q(1, 10), ...q(3, 16, 19)], "PR 曲線 Precision-Recall": q(3, 19),
    "預測對實際 Predicted vs Actual": q(3, 15), "殘差圖 Residual Plot": [...q(1, 39), ...q(3, 24)], "時間序列預測圖": [...q(1, 39), ...q(3, 7, 29)],
    "直方圖 Histogram": q(3, 23), "相關係數熱圖 Correlation Heatmap": [...q(1, 12, 26), ...q(3, 32)],
    "分群散布圖 / t-SNE 圖": [...q(1, 11), ...q(3, 4)], "累積解釋變異圖(PCA)": [...q(1, 45), ...q(3, 35, 46)],
    "監控趨勢圖": q(1, 46), "新舊分布比較圖(漂移)": q(1, 22, 32, 42, 46), "延遲圖 P50 / P95 / P99": q(1, 31),
  })) add(charts.find(c => c.name === name).questions, ids);

  for (const [k, ids] of Object.entries({
    accumulate: q(1, 37), "pipeline-cv": q(3, 47), "grid-search": [...q(1, 36, 41), ...q(3, 11)],
    "keras-cnn": q(3, 44, 49, 50), transfer: q(3, 45), "lasso-ridge": [...q(1, 26), ...q(3, 2, 32)],
  })) add(AIAP_CODES[k].questions, ids);

  const leaf = (n, name) => n.ask ? n.branches.map(b => leaf(b.node, name)).find(Boolean) : n.result === name && n;
  for (const [k, name, ids] of [
    ["model-diagnosis", "欠擬合,或訓練不起來", [...q(1, 39), ...q(3, 27)]], ["model-diagnosis", "過擬合", q(3, 26, 50)], ["model-diagnosis", "資料洩漏", q(1, 41)],
    ["model-diagnosis", "選錯指標", q(3, 19)], ["model-diagnosis", "資料漂移", q(1, 22, 32, 46)],
    ["which-metric", "MSE 或 RMSE", q(3, 38)], ["which-metric", "F1", [...q(1, 10), ...q(3, 16)]],
    ["too-slow", "梯度累積", q(1, 37)], ["safe-launch", "金絲雀部署", q(1, 23)], ["safe-launch", "模型登錄庫 + 固定版本", q(1, 15)],
    ["data-problem", "只在訓練集做過採樣", q(3, 19)], ["data-problem", "統一準則、校準、仲裁", q(3, 13)],
    ["vision-choice", "物件偵測", q(1, 7)], ["vision-choice", "影像嵌入 + 向量檢索", q(1, 35)],
    ["responsible-choice", "同態加密", q(3, 36, 37)], ["responsible-choice", "對抗訓練", q(1, 24)], ["responsible-choice", "分組比較指標", [...q(1, 49), ...q(3, 28)]],
  ]) add(leaf(AIAP_MAPS[k].root, name).questions, ids);

  const stops = Object.values(AIAP_EVOLVE).flatMap(l => l.stops);
  for (const [name, ids] of Object.entries({
    "決策樹 Decision Tree": q(3, 8), "梯度提升 GBDT": q(3, 18), XGBoost: q(3, 18),
    "線性迴歸 Linear Regression": [...q(1, 12), ...q(3, 15, 24)], "Ridge(L2)": q(3, 32), "Lasso(L1)": [...q(1, 26), ...q(3, 2, 32)],
    "MLP(全連接網路)": q(3, 6, 49), "CNN(卷積神經網路)": q(3, 5, 6, 42, 43, 44, 45), "物件偵測 Faster R-CNN / YOLO": q(1, 7), "影像分割 Segmentation": q(1, 34),
    "TF-IDF": q(1, 5), "Word2Vec 詞向量": q(1, 4, 33), "RNN → LSTM": q(3, 7), Transformer: [...q(1, 2, 18), ...q(3, 21)], BERT: q(1, 3, 43),
    "梯度下降 Gradient Descent": q(3, 3, 12), "Momentum(動量)": q(3, 17), Adam: q(3, 17),
    "完整微調 Full Fine-tuning": q(3, 45), "RAG(檢索增強生成)": q(1, 17), DBSCAN: [...q(1, 11, 48), ...q(3, 4)], "PCA(主成分分析)": [...q(1, 12, 45), ...q(3, 35, 46)],
    "GAN(生成對抗網路)": q(1, 20, 40, 44), "擴散模型 Diffusion": q(1, 38, 40), "CLIP / BLIP(圖文模型)": q(1, 35, 50),
  })) add(stops.find(s => s.n === name).q, ids);
})();
