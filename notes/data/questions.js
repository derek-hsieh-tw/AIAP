/* 題庫。id = 次別-科別-題號,例如 2-3-43 = 115 年第二次、第三科、第 43 題。
 * - stem / options / answer 抄自公告試題;選項維持官方 A~D 順序,不洗牌
 * - plain / clues / right / wrong 等解析為自行撰寫,非官方解析
 * - clues[].quote 必須與 stem 的文字完全相同(作答後會在題幹標示)
 * - title 與檔名旁的短標不可洩漏答案;concepts 作答後才顯示
 */
window.AIAP_QUESTIONS = {
  "1-1-48": {
    basics: ["drift"],
    title: "風控模型攔截率下降",
    page: 15,
    stem: "某銀行的信用卡風控模型已穩定上線一年,主要用於偵測盜刷交易提醒。近期在未對模型或特徵工程進行調整的情況下,系統觀察到深夜電商交易的核准率明顯上升,盜刷攔截率下降,但模型 AUC 幾乎維持不變,且交易金額、地區與裝置等特徵分布未出現明顯變化。進一步分析發現,疫情後使用者行為改變,使原本被視為高風險的交易型態逐漸轉為一般消費。下列何者最能敘述此現象的原因?",
    options: {
      A: "資料漂移(Data Drift),因輸入特徵分布發生變化",
      B: "訓練與服務偏差(Training-Serving Skew),因線上與離線特徵處理不一致",
      C: "概念漂移(Concept Drift),因特徵與目標標籤之間的關聯性改變",
      D: "決策閾值偏移(Threshold Shift),因分類門檻設定不當導致預測偏差",
    },
    answer: "C",
    plain: "同樣是「半夜網購」,以前多半是盜刷,現在多半是正常消費。輸入長得一樣,但它代表的意思變了,這就是概念漂移。",
    clues: [
      { quote: "特徵分布未出現明顯變化", why: "輸入沒變,所以不是資料漂移。" },
      { quote: "原本被視為高風險的交易型態逐漸轉為一般消費", why: "同樣的特徵,對應的答案變了。這句直接決定選概念漂移。" },
      { quote: "未對模型或特徵工程進行調整", why: "處理流程沒動過,訓練與服務偏差的可能性低。" },
    ],
    right: "概念漂移是「特徵 → 答案」的關係改變。題目說特徵分布沒變,變的是某種交易型態代表的風險,正好符合定義。",
    wrong: {
      A: "資料漂移是輸入本身的分布改變,例如客群突然變年輕。題目已明說分布沒有明顯變化。",
      B: "這是線上和離線用了不同的特徵算法。題目沒有提到不一致,而且模型已穩定運作一年。",
      D: "最容易誤選。門檻沒有被改過,真正的源頭是使用者行為改變;調整門檻可以是補救方法,但不是原因。",
    },
    doubt: "實務上,概念漂移通常會讓 AUC 跟著下降。題目設定「AUC 幾乎不變」並不典型,也是選項 D 看起來有吸引力的原因。考試時以題目明講的「行為意義改變」為準。",
    remember: "輸入變了 → 資料漂移;輸入沒變、答案變了 → 概念漂移。",
    concepts: ["概念漂移", "資料漂移", "模型監控"],
    related: ["2-3-24"],
    maps: ["model-diagnosis"],
  },

  "1-3-44": {
    basics: ["leakage"],
    title: "LDA + KNN 的交叉驗證流程",
    page: 13,
    context: "Iris 資料集有三種鳶尾花,每類 50 筆,每筆 4 個特徵(花萼、花瓣的長度與寬度)。研究人員想先用 LDA 降維,再用 KNN 分類,並以交叉驗證評估準確率。",
    stem: "研究人員撰寫的程式中(下圖),先用整體資料進行 LDA(Linear Discriminant Analysis)降維,接著再用 KNN(K-Nearest Neighbors)進行分類,並用交叉驗證來評估準確率。請問下列敘述何者正確?",
    code: `from sklearn.model_selection import cross_val_score
from sklearn.neighbors import KNeighborsClassifier
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis

lda = LinearDiscriminantAnalysis()
X_new = lda.fit_transform(X,y)

model = KNeighborsClassifier(n_neighbors=3)
scores = cross_val_score(model, X_new, y, cv=5, scoring="accuracy")
scores.mean()

# 輸出:0.9733333333333334`,
    options: {
      A: "此寫法完全正確,因為先以整體資料進行 LDA 降維,再以交叉驗證測試 KNN,是標準流程",
      B: "此寫法存在資料洩漏(Data Leakage)問題,應將 LDA 納入交叉驗證流程中一併進行",
      C: "雖然流程不夠嚴謹,但結果仍然能夠代表模型真實的泛化能力",
      D: "如果只想驗證 KNN 的分類效果,可以直接跳過 LDA 步驟,以簡化流程",
    },
    answer: "B",
    plain: "交叉驗證就像模擬考,考卷不能事先看過。這段程式先拿全部資料(包含之後要當考卷的部分)去學 LDA,等於偷看了考卷才去考試。",
    clues: [
      { quote: "先用整體資料進行 LDA", why: "「整體資料」四個字就是警訊:切分之前就 fit 了。" },
      { quote: "用交叉驗證來評估準確率", why: "評估要可信,驗證折就不能參與任何 fit。" },
    ],
    right: "LDA 的 fit 發生在切分之前,每一折的驗證資料都已經影響降維方向。而且 LDA 是監督式方法,連標籤 y 都用上,洩漏比 PCA 更直接。正確做法是把 LDA 放進 Pipeline,讓每一折只用訓練部分重新 fit。",
    wrong: {
      A: "順序正是問題所在。標準流程是先切分,再只用訓練折 fit。",
      C: "驗證資料已被看過,分數就不能保證代表泛化能力,可能偏樂觀。",
      D: "拿掉 LDA 等於換了一個模型,沒有回答原本流程哪裡錯。",
    },
    remember: "看到 fit 或 fit_transform 出現在切分之前,先懷疑資料洩漏。",
    walkthrough: [
      {
        label: "✗ 題目的寫法:逐行說明",
        lines: [
          { code: "lda = LinearDiscriminantAnalysis()", note: "建立 LDA 物件,這時還沒學任何東西。" },
          { code: "X_new = lda.fit_transform(X, y)", note: "問題在這行。用全部 150 筆資料和標籤學降維方向,之後的驗證折也包含在內。" },
          { code: "model = KNeighborsClassifier(n_neighbors=3)", note: "建立 KNN,預測時參考最近的 3 個鄰居。" },
          { code: "scores = cross_val_score(model, X_new, y, cv=5)", note: "這裡才切成 5 折,但 X_new 早就看過所有資料,太晚了。" },
        ],
      },
      {
        label: "√ 正確寫法:把 LDA 放進 Pipeline",
        lines: [
          { code: "from sklearn.pipeline import make_pipeline", note: "Pipeline 會把多個步驟綁成一個模型。" },
          { code: "" },
          { code: "pipe = make_pipeline(", note: "" },
          { code: "    LinearDiscriminantAnalysis(),", note: "第一步:降維。" },
          { code: "    KNeighborsClassifier(n_neighbors=3),", note: "第二步:分類。" },
          { code: ")" },
          { code: "scores = cross_val_score(pipe, X, y, cv=5)", note: "傳入原始的 X。每一折都只用訓練部分重新 fit LDA,驗證折保持沒看過。" },
        ],
      },
    ],
    concepts: ["資料洩漏", "交叉驗證", "Pipeline"],
    related: ["2-3-46", "2-3-18", "1-3-45"],
    maps: ["model-diagnosis"],
  },

  "2-1-11": {
    basics: ["rag"],
    title: "客服問答助理找不到條款",
    page: 4,
    stem: "某產險公司已以 RAG(Retrieval-Augmented Generation)建置客服問答助理。評估發現:當檢索結果包含正確條款時,回答正確率超過 95%;但約三成提問的前 5 筆檢索結果都不含正確條款,這類提問多為口語說法,例如顧客問「車子停路邊被刮到」,條款則寫「車體損失」。目前每次提問的推論(Inference)成本已接近預算上限。下列哪一種改善方式最合適?",
    options: {
      A: "以口語問句與對應條款的配對資料微調嵌入(Embedding)模型,提升口語提問檢索到正確條款的比例",
      B: "以歷史客服問答對生成模型進行 LoRA(Low-Rank Adaptation)微調,讓模型學會口語說法與條款用語之間的對應",
      C: "將每次檢索的段落數由 5 筆增加到 30 筆,提高正確條款被納入模型上下文(Context)的機率",
      D: "改用推理能力更強、上下文(Context)更長的大型語言模型作為生成模型,以提升整體回答正確率",
    },
    answer: "A",
    plain: "RAG 像「先翻書、再回答」。這個助理翻對頁時幾乎都答對,問題是常常翻錯頁。所以要改善的是翻書的能力,不是回答的能力。",
    clues: [
      { quote: "當檢索結果包含正確條款時,回答正確率超過 95%", why: "生成端沒有問題,不必動大型語言模型。" },
      { quote: "前 5 筆檢索結果都不含正確條款", why: "問題出在檢索端。" },
      { quote: "口語說法", why: "用詞不同但意思相同,需要讓嵌入模型把兩者拉近。" },
      { quote: "推論(Inference)成本已接近預算上限", why: "會增加每次提問成本的做法都不適合。" },
    ],
    right: "微調嵌入模型後,「被刮到」和「車體損失」的向量會更接近,直接改善檢索。成本主要發生在一次性的訓練和重建索引,送進大型語言模型的內容量不變。",
    wrong: {
      B: "調的是生成模型,但正確條款根本沒被找出來,檢索結果不會因此變好。",
      C: "可能多撈到一些,但送進模型的內容變成約 6 倍,推論成本大增,直接違反預算限制。",
      D: "一樣是在改生成端,而且通常更貴。沒有正確條款,再強的模型也缺少依據。",
    },
    remember: "RAG 出錯先分兩段查:找不到 → 修檢索;找到了卻答錯 → 修生成。",
    concepts: ["RAG", "嵌入模型", "檢索品質"],
    related: ["1-3-22", "2-1-8", "2-1-3"],
    maps: [],
  },

  "2-3-25": {
    basics: ["metrics"],
    title: "假評論偵測該看哪個指標",
    page: 9,
    stem: "某電商評估假評論偵測模型,以假評論為正類(Positive Class),測試資料中假評論僅占 1%。模型甲將所有評論判為真實,準確率(Accuracy)達 99%;模型乙準確率為 98.7%,可找出六成假評論,但判為假的評論中僅四成確實為假。團隊希望使用單一指標,同時反映假評論的漏抓情形與送審名單的可靠程度。下列指標何者最合適?",
    options: {
      A: "正類 F1 分數(F1-score)",
      B: "整體準確率(Accuracy)",
      C: "特異度(Specificity)",
      D: "正類召回率(Recall)",
    },
    answer: "A",
    plain: "模型甲什麼都沒抓,準確率卻有 99%,可見準確率在這裡會騙人。要同時看「有沒有漏抓」和「抓的準不準」,就用把兩者合在一起的 F1。",
    clues: [
      { quote: "假評論僅占 1%", why: "資料極度不平衡,準確率會失真。" },
      { quote: "單一指標,同時反映", why: "要一個能合併兩件事的指標。" },
      { quote: "漏抓情形", why: "對應召回率(Recall)。" },
      { quote: "送審名單的可靠程度", why: "對應精確率(Precision)。" },
    ],
    right: "F1 是精確率和召回率的調和平均,其中一個很低,F1 就會被拉低。模型乙的 F1 = 2 × 0.4 × 0.6 ÷ (0.4 + 0.6) = 0.48;模型甲一則都沒抓到,F1 記為 0,高下立判。",
    table: {
      caption: "用 10,000 則評論驗算(假評論 100 則)",
      head: ["", "抓到的假評論", "漏抓", "誤抓", "準確率", "召回率", "F1"],
      rows: [
        ["模型甲", "0", "100", "0", "99%", "0%", "0"],
        ["模型乙", "60", "40", "90", "98.7%", "60%", "0.48"],
      ],
    },
    wrong: {
      B: "什麼都不抓的模型甲反而比較高分,完全看不出漏抓。",
      C: "特異度看的是真實評論有沒有被判對。模型甲的特異度是 100%,同樣看不出漏抓。",
      D: "只反映漏抓。如果把所有評論都判為假,召回率就是 100%,但送審名單毫無參考價值。",
    },
    remember: "漏抓看 Recall,抓得準看 Precision,兩個都要就看 F1。",
    concepts: ["F1", "精確率與召回率", "資料不平衡"],
    related: ["1-3-12", "1-3-32", "2-3-33"],
    maps: ["model-diagnosis"],
  },

  "2-3-43": {
    title: "移除 optimizer.zero_grad()",
    page: 15,
    context: "工程師使用 PyTorch 建立一個三分類的多層感知器(MLP),對表格資料進行訓練。(甲)為前一題要填入的程式碼,答案是 loss.backward()。",
    stem: "承上題,將 optimizer.zero_grad() 這一行移除,最可能發生下列何種情況?",
    code: `import torch
import torch.nn as nn

torch.manual_seed(0)

X = torch.randn(64, 8)            # 64 筆資料,每筆 8 個特徵
y = torch.randint(0, 3, (64,))    # 3 個類別的整數標籤

model = nn.Sequential(
    nn.Linear(8, 16),
    nn.ReLU(),
    nn.Linear(16, 3)
)

criterion = nn.CrossEntropyLoss()
optimizer = torch.optim.SGD(model.parameters(), lr=0.1)

for epoch in range(20):
    optimizer.zero_grad()
    logits = model(X)
    loss = criterion(logits, y)
    (甲)
    optimizer.step()`,
    options: {
      A: "程式立即拋出 RuntimeError 而中斷執行",
      B: "各次迭代計算出的梯度會不斷累加,參數更新將使用累積後的梯度",
      C: "模型參數完全不會被更新",
      D: "學習率 lr 會在每個 epoch 自動歸零",
    },
    answer: "B",
    plain: "梯度就像計算機上的數字。PyTorch 每次算梯度都是「加上去」,不是「換成新的」。沒有先按歸零,這一次的結果就會混進前面每一次的數字。",
    clues: [
      { quote: "optimizer.zero_grad()", why: "zero = 歸零,grad = 梯度。拿掉它,舊梯度就留著。" },
    ],
    right: "backward() 會把新梯度加到參數的 .grad 上。沒有歸零,這段程式每個 epoch 更新 1 次,所以第 2 個 epoch 用的是第 1 + 2 次的梯度,第 3 個 epoch 用的是第 1 + 2 + 3 次,更新方向和大小都會失真。",
    wrong: {
      A: "累加梯度是合法操作,程式會照常執行。這也是它危險的地方:不報錯,只是訓練結果變差。",
      C: "optimizer.step() 還在,參數照樣會更新,只是用了錯的梯度。",
      D: "zero_grad 清的是梯度,和學習率 lr 無關。",
    },
    remember: "PyTorch 的梯度預設會累加。平常要清掉;刻意不清,就是「梯度累積」技巧(見第 44 題)。",
    concepts: ["PyTorch 訓練迴圈", "梯度累加"],
    related: ["2-3-42", "2-3-44", "1-3-50"],
    maps: [],
    codes: ["train-loop"],
  },
};
