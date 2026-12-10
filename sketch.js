let sceneManager; // 儲存 3D 場景實例的變數
let viewSize = 28; // 攝影機距離基準值（viewSize），透過滑鼠滾輪調整縮放
let isLeftMouseDown = false; // 記錄滑鼠左鍵是否處於按下狀態
let hasDraggedCamera = false; // 記錄本次滑鼠按下期間是否發生拖曳旋轉
let pressStartX = 0; // 記錄滑鼠按下時的起始 X 座標
let pressStartY = 0; // 記錄滑鼠按下時的起始 Y 座標
let prevMouseX = 0; // 記錄前一個影格的滑鼠 X 座標
let prevMouseY = 0; // 記錄前一個影格的滑鼠 Y 座標
let isGameStarted = false; // 控制遊戲是否已開始（開始前先顯示角色設定面板）

let eventBannerText = ''; // 畫面上方事件通知橫幅文字
let eventBannerColor = '#0284c7'; // 事件通知橫幅背景色
let eventBannerTimer = 0; // 事件通知橫幅剩餘顯示時間（秒）

let uiPanel; // 存放遊戲開始前角色設定面板 DOM 的變數
let nameInput; // 存放玩家暱稱輸入框的變數
let shirtSelect; // 存放上衣顏色下拉選單的變數
let hairSelect; // 存放頭髮顏色下拉選單的變數
let hatCheckbox; // 存放是否戴帽子的核取方塊
let backpackCheckbox; // 存放是否背背包的核取方塊
let petCheckbox; // 存放是否帶寵物的核取方塊

function setup() { // p5.js 初始化函式，程式啟動時執行一次
  createCanvas(windowWidth, windowHeight); // 建立與視窗同寬高的 p5.js 2D 疊加畫布
  sceneManager = new ChristmasPlatformScene(width, height, viewSize); // 建立 3D 聖誕水上平台場景
  sceneManager.onNotifyEvent = (msg, bgHex = '#0284c7', duration = 4.2) => { // 綁定場景事件橫幅通知回呼
    eventBannerText = msg; // 設定通知訊息
    eventBannerColor = bgHex; // 設定橫幅顏色
    eventBannerTimer = duration; // 設定顯示秒數
  };
  createStartCustomizerUI(); // 建立遊戲開始前的角色設定介面
  prevMouseX = mouseX; // 初始化前一次滑鼠 X 座標
  prevMouseY = mouseY; // 初始化前一次滑鼠 Y 座標
}

function createStartCustomizerUI() { // 建立遊戲開始前設定玩家外觀與暱稱的介面
  uiPanel = createDiv(''); // 建立設定面板容器
  uiPanel.position(width / 2 - 195, Math.max(20, height / 2 - 245)); // 將面板置中於畫面
  uiPanel.style('width', '390px'); // 設定面板寬度
  uiPanel.style('padding', '20px 22px'); // 設定面板內距
  uiPanel.style('background', 'rgba(255, 255, 255, 0.95)'); // 設定半透明白色卡片背景
  uiPanel.style('border-radius', '16px'); // 設定圓角邊框
  uiPanel.style('box-shadow', '0 12px 32px rgba(15, 23, 42, 0.24)'); // 設定柔和陰影
  uiPanel.style('font-family', 'sans-serif'); // 設定字型
  uiPanel.style('color', '#0f172a'); // 設定深色文字
  uiPanel.style('z-index', '20'); // 確保設定面板位於最上層

  const title = createElement('h2', '❄️ 角色設定與冰雪尋糖冒險'); // 建立設定面板標題
  title.parent(uiPanel); // 放入面板容器
  title.style('margin', '0 0 12px 0'); // 設定標題外距
  title.style('font-size', '20px'); // 設定標題字級

  const nameLabel = createDiv('玩家暱稱：'); // 建立暱稱標籤
  nameLabel.parent(uiPanel); // 放入面板
  nameLabel.style('font-weight', 'bold'); // 粗體顯示
  nameLabel.style('margin-bottom', '4px'); // 下方留白

  nameInput = createInput('冰雪旅人'); // 建立暱稱輸入框並給予預設值
  nameInput.parent(uiPanel); // 放入面板
  nameInput.style('width', '100%'); // 撐滿面板寬度
  nameInput.style('box-sizing', 'border-box'); // 含內距計算寬度
  nameInput.style('padding', '8px 10px'); // 設定輸入框內距
  nameInput.style('margin-bottom', '10px'); // 設定下方間距
  nameInput.style('border', '1px solid #cbd5e1'); // 設定邊框顏色
  nameInput.style('border-radius', '8px'); // 設定圓角

  const shirtLabel = createDiv('初始衣服顏色：'); // 建立上衣顏色標籤
  shirtLabel.parent(uiPanel); // 放入面板
  shirtLabel.style('font-weight', 'bold'); // 粗體顯示
  shirtLabel.style('margin-bottom', '4px'); // 下方留白

  shirtSelect = createSelect(); // 建立上衣顏色選單
  shirtSelect.parent(uiPanel); // 放入面板
  shirtSelect.option('天藍外套', '#0ea5e9'); // 選項：天藍外套
  shirtSelect.option('草莓粉衣', '#ec4899'); // 選項：草莓粉衣
  shirtSelect.option('松葉綠衣', '#10b981'); // 選項：松葉綠衣
  shirtSelect.option('奶油黃衣', '#eab308'); // 選項：奶油黃衣
  shirtSelect.style('width', '100%'); // 撐滿寬度
  shirtSelect.style('padding', '7px 8px'); // 設定內距
  shirtSelect.style('margin-bottom', '8px'); // 設定下方間距
  shirtSelect.style('border-radius', '8px'); // 設定圓角

  const secretHint = createDiv( // 說明糖果、愛紗服裝、毒糖果與雪怪機制
    '❄️ 蒐集 5 顆聖誕糖果可解鎖【華麗愛紗公主服裝】（走過結霜＋空白鍵噴雪攻擊）！<br>' +
    '⚠️ 小心混在其中的毒糖果，吃到會引來雪怪追擊（未解鎖服裝可到房屋旁拿雪杖反擊，打 5 次擊倒）！'
  );
  secretHint.parent(uiPanel); // 放入面板
  secretHint.style('font-size', '12px'); // 設定小字體
  secretHint.style('line-height', '1.45'); // 行高
  secretHint.style('color', '#0369a1'); // 冰藍色提示文字
  secretHint.style('background', '#f0f9ff'); // 淡冰藍背景提示條
  secretHint.style('padding', '8px 10px'); // 內距
  secretHint.style('border-radius', '8px'); // 圓角
  secretHint.style('margin-bottom', '10px'); // 下方間距

  const hairLabel = createDiv('頭髮顏色：'); // 建立頭髮顏色標籤
  hairLabel.parent(uiPanel); // 放入面板
  hairLabel.style('font-weight', 'bold'); // 粗體顯示
  hairLabel.style('margin-bottom', '4px'); // 下方留白

  hairSelect = createSelect(); // 建立頭髮顏色選單
  hairSelect.parent(uiPanel); // 放入面板
  hairSelect.option('濃黑髮', '#1e293b'); // 選項：濃黑髮
  hairSelect.option('栗子棕', '#78350f'); // 選項：栗子棕
  hairSelect.option('亞麻金', '#d97706'); // 選項：亞麻金
  hairSelect.option('莓果紫', '#7e22ce'); // 選項：莓果紫
  hairSelect.style('width', '100%'); // 撐滿寬度
  hairSelect.style('padding', '7px 8px'); // 設定內距
  hairSelect.style('margin-bottom', '10px'); // 設定下方間距
  hairSelect.style('border-radius', '8px'); // 設定圓角

  const toggleBox = createDiv(''); // 建立配件勾選區容器
  toggleBox.parent(uiPanel); // 放入面板
  toggleBox.style('display', 'flex'); // 彈性排版
  toggleBox.style('flex-direction', 'column'); // 垂直排列勾選項
  toggleBox.style('gap', '5px'); // 勾選項間距
  toggleBox.style('margin-bottom', '14px'); // 底部留白

  hatCheckbox = createCheckbox(' 戴帽子', true); // 建立是否戴帽子核取方塊
  hatCheckbox.parent(toggleBox); // 放入勾選區

  backpackCheckbox = createCheckbox(' 背背包', true); // 建立是否背背包核取方塊
  backpackCheckbox.parent(toggleBox); // 放入勾選區

  petCheckbox = createCheckbox(' 帶寵物', true); // 建立是否帶寵物核取方塊
  petCheckbox.parent(toggleBox); // 放入勾選區

  const startBtn = createButton('✨ 進入聖誕平台世界'); // 建立開始遊戲按鈕
  startBtn.parent(uiPanel); // 放入面板
  startBtn.style('width', '100%'); // 撐滿寬度
  startBtn.style('padding', '10px'); // 設定按鈕內距
  startBtn.style('background', '#0284c7'); // 冰藍按鈕底色
  startBtn.style('color', '#ffffff'); // 白色文字
  startBtn.style('font-weight', 'bold'); // 粗體字
  startBtn.style('font-size', '15px'); // 按鈕字級
  startBtn.style('border', 'none'); // 移除預設邊框
  startBtn.style('border-radius', '10px'); // 圓角
  startBtn.style('cursor', 'pointer'); // 游標變為手型
  startBtn.mousePressed(startGameWithCustomization); // 點擊開始遊戲並套用設定
}

function startGameWithCustomization() { // 讀取玩家設定並正式開始遊戲
  const rawName = (nameInput.value() || '').trim(); // 取得輸入的暱稱並去除前後空白
  const nickname = rawName.length > 0 ? rawName : '冰雪旅人'; // 若空白則使用預設暱稱
  const shirtVal = shirtSelect.value(); // 取得選擇的衣服顏色
  const hairHex = hairSelect.value(); // 取得選擇的頭髮顏色
  const hasHat = hatCheckbox.checked(); // 取得是否戴帽子
  const hasBackpack = backpackCheckbox.checked(); // 取得是否背背包
  const hasPet = petCheckbox.checked(); // 取得是否帶寵物

  sceneManager.configurePlayer({ // 將玩家設定套用至 3D 場景中的玩家角色
    nickname, // 玩家暱稱
    shirtColor: shirtVal, // 衣服顏色
    hairColor: hairHex, // 頭髮顏色
    hasHat, // 是否戴帽子
    hasBackpack, // 是否背背包
    hasPet // 是否帶寵物
  });

  isGameStarted = true; // 標記遊戲已開始
  uiPanel.hide(); // 隱藏開始設定面板
}

function draw() { // p5.js 主繪圖迴圈，每幀執行
  clear(); // 清除 2D 畫布，讓下層 Three.js 3D 場景透出

  let dt = (deltaTime || 16) / 1000; // 將本影格時間差由毫秒換算為秒
  let isRunning = keyIsDown(SHIFT); // 偵測是否按住 Shift 鍵以啟用奔跑
  sceneManager.update(dt, isRunning, isGameStarted); // 更新 3D 場景、雪花、糖果、結霜、雪怪與玩家移動
  sceneManager.render(); // 渲染 Three.js 3D 場景

  if (isGameStarted) { // 遊戲開始後在 2D 畫布繪製頭頂名牌、雪怪血量條與狀態欄
    drawPlayerNicknameTag(); // 投影並繪製玩家頭頂暱稱
    drawYetiHealthBars(); // 投影並繪製雪怪頭頂血量條
    drawHudHint(isRunning); // 繪製左上角操作與裝備／糖果進度

    if (eventBannerTimer > 0) { // 若有事件通知橫幅則顯示
      eventBannerTimer -= dt; // 遞減顯示時間
      drawEventBanner(); // 繪製通知橫幅
    }
  }
}

function drawPlayerNicknameTag() { // 將玩家 3D 頭頂位置投影到螢幕並繪製暱稱
  const screenPos = sceneManager.getPlayerScreenPosition(); // 取得玩家頭頂的螢幕座標
  if (!screenPos || !screenPos.visible) return; // 若在攝影機後方則不繪製

  push(); // 儲存 p5.js 繪圖狀態
  textAlign(CENTER, BOTTOM); // 水平置中、垂直靠底對齊
  textSize(14); // 設定暱稱字級
  const prefix = sceneManager.hasUnlockedElsaOutfit ? '👑 ' : ''; // 解鎖愛紗服裝後加上皇冠圖示
  const label = prefix + (sceneManager.playerNickname || '玩家'); // 組合顯示文字
  const padX = 10; // 左右內距
  const boxW = textWidth(label) + padX * 2; // 計算名牌背景寬度
  const boxH = 24; // 名牌背景高度

  noStroke(); // 無外框
  fill(sceneManager.hasUnlockedElsaOutfit ? color(2, 132, 199, 215) : color(15, 23, 42, 195)); // 解鎖後升級為冰晶藍名牌
  rect(screenPos.x - boxW / 2, screenPos.y - boxH, boxW, boxH, 10); // 繪製圓角名牌底框

  fill(255, 255, 255); // 白色暱稱文字
  text(label, screenPos.x, screenPos.y - 5); // 繪製玩家暱稱文字
  pop(); // 還原 p5.js 繪圖狀態
}

function drawYetiHealthBars() { // 將場景中存活雪怪頭頂投影到螢幕並繪製血量條（滿血 5 格）
  const bars = sceneManager.getYetiHealthScreenData(); // 取得所有存活雪怪的螢幕座標與血量
  for (const item of bars) { // 逐隻繪製雪怪血量條
    if (!item.visible) continue; // 若在攝影機後方則跳過

    push(); // 儲存繪圖狀態
    const barW = 92; // 血量條總寬度
    const barH = 12; // 血量條高度
    const bx = item.x - barW / 2; // 左上角 X
    const by = item.y - 22; // 左上角 Y

    noStroke(); // 無描邊
    fill(15, 23, 42, 210); // 深色背景框
    rect(bx - 4, by - 18, barW + 8, barH + 22, 8); // 繪製外框底板

    fill(254, 202, 202); // 淺紅標題文字
    textAlign(CENTER, TOP); // 置中對齊
    textSize(11); // 小字體
    textStyle(BOLD); // 粗體
    text(`👹 雪怪 HP ${item.hp}/${item.maxHp}`, item.x, by - 15); // 顯示雪怪與剩餘血量數字

    fill(51, 65, 85); // 血條底槽灰色
    rect(bx, by, barW, barH, 4); // 繪製血條底槽

    const ratio = constrain(item.hp / item.maxHp, 0, 1); // 計算目前血量比例
    fill(ratio > 0.4 ? color(239, 68, 68) : color(245, 158, 11)); // 血量顏色（低血量轉橘黃警示）
    rect(bx, by, barW * ratio, barH, 4); // 繪製目前血量條

    stroke(15, 23, 42, 180); // 分隔線顏色
    strokeWeight(1); // 分隔線粗細
    for (let s = 1; s < item.maxHp; s++) { // 繪製 5 格血量刻度分隔線
      const sx = bx + (barW / item.maxHp) * s; // 刻度 X 座標
      line(sx, by, sx, by + barH); // 畫出刻度線
    }
    pop(); // 還原繪圖狀態
  }
}

function drawHudHint(isRunning) { // 繪製左上角操作說明、糖果進度與武器／服裝狀態
  const collected = sceneManager.collectedCandies; // 已蒐集正常糖果數
  const total = sceneManager.totalCandies; // 解鎖所需糖果總數（5 顆）
  const isElsa = sceneManager.hasUnlockedElsaOutfit; // 是否已解鎖華麗愛紗公主服裝
  const hasWand = sceneManager.playerHasSnowWand; // 是否已拾取房屋旁的雪杖

  let skillLine = '• 空白鍵：尚未取得武器（請集滿 5 糖果或到房屋旁拿雪杖）'; // 預設空白鍵提示
  if (isElsa) { // 若已解鎖愛紗公主服裝
    skillLine = '• 空白鍵：❄️ 愛紗冰晶噴雪攻擊（打雪怪 5 次擊倒）'; // 愛紗噴雪提示
  } else if (hasWand) { // 若尚未解鎖愛紗服裝但已拿到房屋旁的雪杖
    skillLine = '• 空白鍵：🪄 揮動雪杖攻擊（打雪怪 5 次擊倒）'; // 雪杖攻擊提示
  }

  push(); // 儲存繪圖狀態
  noStroke(); // 無邊框
  fill(15, 23, 42, 180); // 半透明深藍底框
  rect(14, 14, 385, 126, 12); // 繪製提示底框

  fill(isElsa ? color(125, 211, 252) : color(254, 240, 138)); // 依解鎖狀態切換標題色
  textSize(14); // 設定文字大小
  textStyle(BOLD); // 粗體顯示任務進度
  textAlign(LEFT, TOP); // 左上對齊
  const statusStr = isElsa ? '【華麗愛紗公主服裝已解鎖 ✨】' : '（集滿 5 顆解鎖愛紗服裝）'; // 狀態文字
  text(`🍬 聖誕糖果：${collected} / ${total} ${statusStr}`, 24, 22); // 顯示糖果進度

  textStyle(NORMAL); // 恢復一般字重
  fill(255, 255, 255); // 白色文字
  textSize(13); // 設定文字大小
  text('• 點擊平台或橋面移動（小心混入的毒糖果會引出雪怪！）', 24, 46); // 移動與毒糖果提示
  text(skillLine, 24, 67); // 空白鍵攻擊提示
  text('• 按住 Shift：' + (isRunning ? '奔跑中 ⚡' : '奔跑加速') + (isElsa ? ' ｜ 走過路徑自動結霜 ❄️' : ''), 24, 88); // 奔跑與結霜提示
  text('• 左鍵拖曳：旋轉視角 ｜ 滾輪：縮放 viewSize', 24, 109); // 攝影機操作說明
  pop(); // 還原繪圖狀態
}

function drawEventBanner() { // 繪製畫面上方重要事件提示橫幅
  push(); // 儲存繪圖狀態
  const bannerW = 470; // 橫幅寬度
  const bannerH = 52; // 橫幅高度
  const bx = width / 2 - bannerW / 2; // 水平置中 X
  const by = 22; // 頂部位置 Y

  noStroke(); // 無邊框
  fill(eventBannerColor); // 套用事件主題底色
  rect(bx, by, bannerW, bannerH, 14); // 繪製圓角橫幅

  stroke(255, 255, 255, 200); // 白色內框
  strokeWeight(2); // 框線粗細
  noFill(); // 僅畫外框
  rect(bx + 3, by + 3, bannerW - 6, bannerH - 6, 11); // 繪製內層邊框

  noStroke(); // 清除描邊
  fill(255, 255, 255); // 白色文字
  textAlign(CENTER, CENTER); // 置中對齊
  textSize(15); // 字級
  textStyle(BOLD); // 粗體
  text(eventBannerText, width / 2, by + bannerH / 2); // 繪製事件文字
  pop(); // 還原繪圖狀態
}

function keyPressed() { // p5.js 鍵盤按下事件
  if (!isGameStarted) return; // 遊戲尚未開始時不觸發攻擊
  if (keyCode === 32) { // 按下空白鍵（Space）
    sceneManager.triggerPlayerSpaceAction(); // 觸發愛紗噴雪攻擊或雪杖攻擊
    return false; // 防止空白鍵捲動網頁
  }
}

function mousePressed() { // p5.js 滑鼠按下事件
  if (!isGameStarted) return; // 遊戲尚未開始時不處理場景滑鼠操作
  if (mouseButton === LEFT) { // 若按下滑鼠左鍵
    isLeftMouseDown = true; // 標記左鍵按下
    hasDraggedCamera = false; // 重置拖曳旗標
    pressStartX = mouseX; // 記錄按下起點 X
    pressStartY = mouseY; // 記錄按下起點 Y
    prevMouseX = mouseX; // 記錄前一點 X
    prevMouseY = mouseY; // 記錄前一點 Y
  }
}

function mouseDragged() { // p5.js 滑鼠拖曳事件
  if (!isGameStarted) return; // 遊戲尚未開始時不旋轉攝影機
  if (isLeftMouseDown && mouseButton === LEFT) { // 左鍵按住拖曳時旋轉攝影機角度
    let dx = mouseX - prevMouseX; // 計算水平位移
    let dy = mouseY - prevMouseY; // 計算垂直位移
    if (dist(pressStartX, pressStartY, mouseX, mouseY) > 5) { // 移動超過 5 像素視為旋轉視角而非單純點擊
      hasDraggedCamera = true; // 標記已拖曳攝影機
    }
    sceneManager.rotateCamera(dx * 0.007, dy * 0.005); // 旋轉攝影機水平角與俯仰角
    prevMouseX = mouseX; // 更新前一點 X
    prevMouseY = mouseY; // 更新前一點 Y
  }
}

function mouseReleased() { // p5.js 滑鼠放開事件
  if (!isGameStarted) return; // 遊戲尚未開始時不處理
  if (mouseButton === LEFT && isLeftMouseDown) { // 若放開滑鼠左鍵
    if (!hasDraggedCamera) { // 若為短按點擊而非拖曳旋轉，讓玩家移動到點擊位置
      sceneManager.movePlayerToScreenPoint(mouseX, mouseY); // 計算點擊位置並設定玩家目標點
    }
    isLeftMouseDown = false; // 重置左鍵按下狀態
    hasDraggedCamera = false; // 重置拖曳旗標
  }
}

function mouseWheel(event) { // p5.js 滑鼠滾輪事件
  viewSize = constrain(viewSize + event.delta * 0.015, 12, 60); // 調整 viewSize 並限制在 12 到 60 之間
  if (sceneManager) { // 確認場景存在
    sceneManager.setViewSize(viewSize); // 套用新 viewSize 縮放距離
  }
  return false; // 阻止瀏覽器預設頁面捲動
}

function windowResized() { // p5.js 視窗大小改變事件
  resizeCanvas(windowWidth, windowHeight); // 調整 p5.js 畫布大小
  if (sceneManager) { // 確認 3D 場景存在
    sceneManager.resize(windowWidth, windowHeight); // 同步調整 Three.js 渲染器與攝影機長寬比
  }
  if (uiPanel && !isGameStarted) { // 若設定面板仍在顯示，重新置中
    uiPanel.position(width / 2 - 195, Math.max(20, height / 2 - 245)); // 更新面板位置
  }
}