class ChristmasPlatformScene { // 3D 聖誕水上平台、糖果蒐集、愛紗服裝結霜、雪杖與雪怪戰鬥場景類別
  constructor(width, height, viewSize = 28) { // 建構子，接收寬高與初始 viewSize
    this.width = width; // 儲存畫布寬度
    this.height = height; // 儲存畫布高度
    this.viewSize = viewSize; // 儲存攝影機距離基準值 viewSize
    this.fov = 35; // 固定視角（不隨游標上下移動改變）
    this.azimuth = Math.PI / 4; // 水平方位角 45 度
    this.elevation = Math.PI / 4; // 垂直俯仰角 45 度（從右上方往下看）
    this.time = 0; // 累積經過時間

    this.playerNickname = '冰雪旅人'; // 玩家暱稱預設值
    this.playerOptions = { // 玩家外觀預設設定
      shirtColor: '#0ea5e9', // 衣服顏色
      hairColor: '#1e293b', // 頭髮顏色
      hasHat: true, // 是否戴帽子
      hasBackpack: true, // 是否背背包
      hasPet: true // 是否帶寵物
    };

    this.totalCandies = 5; // 集滿 5 顆正常聖誕糖果即可解鎖華麗愛紗公主服裝
    this.collectedCandies = 0; // 目前已蒐集的正常聖誕糖果數量
    this.hasUnlockedElsaOutfit = false; // 記錄是否已解鎖華麗愛紗公主服裝
    this.playerHasSnowWand = false; // 記錄玩家是否已於房屋旁拾取雪杖
    this.wandSwingTimer = 0; // 雪杖揮擊動畫計時器
    this.onNotifyEvent = null; // 外部事件橫幅通知回呼函式

    this.candies = []; // 儲存場景中所有聖誕糖果（含正常糖果與機率性毒糖果）
    this.snowWands = []; // 儲存房屋旁邊可拾取的雪杖
    this.frostPatches = []; // 儲存愛紗公主走過路徑留下的結霜地面貼片
    this.lastFrostPos = new THREE.Vector3(999, 999, 999); // 記錄上一次生成結霜的位置
    this.snowSprays = []; // 儲存按空白鍵噴出的雪花粒子攻擊特效
    this.yetis = []; // 儲存吃到毒糖果後出現追擊玩家的雪怪陣列

    this.scene = new THREE.Scene(); // 建立 Three.js 場景
    this.scene.background = new THREE.Color(0x87ceeb); // 設定背景顏色為天藍色

    this.camera = new THREE.PerspectiveCamera( // 建立透視攝影機
      this.fov, // 視角（度）
      this.width / this.height, // 長寬比
      0.1, // 近裁剪面
      300 // 遠裁剪面
    );

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); // 建立反鋸齒透明渲染器
    this.renderer.setSize(this.width, this.height); // 設定渲染尺寸
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); // 設定像素比
    this.renderer.shadowMap.enabled = true; // 啟用陰影貼圖
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; // 啟用柔和陰影

    this.renderer.domElement.style.position = 'fixed'; // 固定定位 Three.js 畫布
    this.renderer.domElement.style.top = '0'; // 對齊上方
    this.renderer.domElement.style.left = '0'; // 對齊左側
    this.renderer.domElement.style.zIndex = '0'; // 置於底層顯示
    this.renderer.domElement.style.pointerEvents = 'none'; // 交由 p5.js 處理滑鼠事件
    document.body.appendChild(this.renderer.domElement); // 加入網頁 DOM

    this.raycaster = new THREE.Raycaster(); // 建立射線投射器用於點擊地面定位
    this.stripeTexture = this.buildYellowBlackStripeTexture(); // 建立黃黑斜條紋貼圖
    this.walkableMeshes = []; // 儲存可通行的平台與橋面網格
    this.obstacles = []; // 儲存不可穿越的房屋、裝飾物品與路人碰撞體（{ x, z, radius }）
    this.characters = []; // 儲存自動移動的路人與寵物

    this.initLights(); // 初始化光源與柔和陰影
    this.buildWaterSurface(); // 建立淡藍色水面
    this.buildPlatforms(); // 建立 3 塊側面黃黑斜條紋方形平台
    this.buildBridges(); // 建立連接各平台的黃色欄杆橋
    this.buildHousesAndChristmasDecorations(); // 建立聖誕房屋、聖誕樹、禮物與裝飾
    this.buildTreesAndProps(); // 建立多邊形樹（綠／紫）、長椅與路燈
    this.buildSnowWandsNearHouses(); // 在房屋旁邊放置可拾取的雪杖
    this.buildChristmasCandies(); // 在場景各處分布聖誕糖果（含機率性毒糖果）
    this.buildNpcCharacters(); // 建立走路與騎腳踏車的 NPC 路人
    this.buildSnowfall(); // 建立下雪粒子系統
    this.buildPlayerCharacter(); // 建立可由玩家控制的球頭膠囊角色
    this.syncCameraPosition(); // 依右上方 45 度與 viewSize 設定攝影機位置
  }

  createCapsuleMesh(radius, cylinderLength, material, radialSegments = 10) { // 用圓柱＋上下球體拼出膠囊模型
    const group = new THREE.Group(); // 建立膠囊群組

    const cylGeo = new THREE.CylinderGeometry(radius, radius, cylinderLength, radialSegments); // 中央圓柱
    const cylMesh = new THREE.Mesh(cylGeo, material); // 圓柱網格
    cylMesh.castShadow = true; // 投射陰影
    cylMesh.receiveShadow = true; // 接收陰影
    group.add(cylMesh); // 加入圓柱

    const capGeo = new THREE.SphereGeometry(radius, radialSegments, 8); // 端點球體
    const topCap = new THREE.Mesh(capGeo, material); // 上端球體
    topCap.position.y = cylinderLength / 2; // 移至頂端
    topCap.castShadow = true; // 投射陰影
    topCap.receiveShadow = true; // 接收陰影
    group.add(topCap); // 加入上端球體

    const botCap = new THREE.Mesh(capGeo, material); // 下端球體
    botCap.position.y = -cylinderLength / 2; // 移至底端
    botCap.castShadow = true; // 投射陰影
    botCap.receiveShadow = true; // 接收陰影
    group.add(botCap); // 加入下端球體

    return group; // 回傳膠囊群組
  }

  buildYellowBlackStripeTexture() { // 繪製平台側面黃黑斜條紋貼圖
    const canvas = document.createElement('canvas'); // 建立 Canvas
    canvas.width = 256; // 設定寬度
    canvas.height = 128; // 設定高度
    const ctx = canvas.getContext('2d'); // 取得 2D 繪圖環境

    ctx.fillStyle = '#facc15'; // 警示黃底色
    ctx.fillRect(0, 0, canvas.width, canvas.height); // 填滿底色

    ctx.fillStyle = '#18181b'; // 深黑斜條紋
    const band = 32; // 斜紋寬度
    for (let x = -canvas.height; x < canvas.width + canvas.height; x += band * 2) { // 繪製斜條紋
      ctx.beginPath(); // 開始路徑
      ctx.moveTo(x, 0); // 左上點
      ctx.lineTo(x + band, 0); // 右上點
      ctx.lineTo(x + band - canvas.height, canvas.height); // 右下點
      ctx.lineTo(x - canvas.height, canvas.height); // 左下點
      ctx.closePath(); // 閉合路徑
      ctx.fill(); // 填滿黑色
    }

    const texture = new THREE.CanvasTexture(canvas); // 轉為 Three.js 貼圖
    texture.wrapS = THREE.RepeatWrapping; // 水平重複
    texture.wrapT = THREE.RepeatWrapping; // 垂直重複
    texture.repeat.set(3, 1); // 設定重複次數
    return texture; // 回傳貼圖
  }

  initLights() { // 建立光源與柔和陰影
    const hemiLight = new THREE.HemisphereLight(0xf0f9ff, 0x7dd3fc, 0.9); // 半球光
    hemiLight.position.set(0, 35, 0); // 設定位置
    this.scene.add(hemiLight); // 加入場景

    const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.35); // 平行光模擬陽光
    sunLight.position.set(20, 28, 18); // 右上方光源
    sunLight.castShadow = true; // 投射陰影

    sunLight.shadow.mapSize.width = 2048; // 陰影貼圖寬度
    sunLight.shadow.mapSize.height = 2048; // 陰影貼圖高度
    sunLight.shadow.camera.near = 2; // 近裁剪面
    sunLight.shadow.camera.far = 90; // 遠裁剪面
    const shadowBound = 28; // 陰影範圍
    sunLight.shadow.camera.left = -shadowBound; // 左邊界
    sunLight.shadow.camera.right = shadowBound; // 右邊界
    sunLight.shadow.camera.top = shadowBound; // 上邊界
    sunLight.shadow.camera.bottom = -shadowBound; // 下邊界
    sunLight.shadow.bias = -0.0005; // 避免陰影條紋
    sunLight.shadow.radius = 4.5; // 柔和陰影半徑

    this.scene.add(sunLight); // 加入平行光
  }

  buildWaterSurface() { // 建立淡藍色水面
    const waterGeo = new THREE.PlaneGeometry(180, 180, 24, 24); // 大水面幾何體
    waterGeo.rotateX(-Math.PI / 2); // 水平鋪展

    const waterMat = new THREE.MeshStandardMaterial({ // 淡藍色水面材質
      color: 0xbae6fd, // 淡藍色水色
      roughness: 0.22, // 粗糙度
      metalness: 0.08, // 金屬感
      transparent: true, // 啟用透明
      opacity: 0.88 // 不透明度
    });

    this.waterMesh = new THREE.Mesh(waterGeo, waterMat); // 水面網格
    this.waterMesh.position.y = -0.6; // 水面高度
    this.waterMesh.receiveShadow = true; // 接收陰影
    this.scene.add(this.waterMesh); // 加入場景
  }

  buildPlatforms() { // 建立 3 塊側面黃黑斜條紋方形平台
    const specs = [ // 3 塊方形平台參數
      { x: -8.0, z: -3.5, size: 9.0, height: 1.4 }, // 平台 0
      { x: 8.0, z: -2.0, size: 8.5, height: 1.4 }, // 平台 1
      { x: 0.5, z: 8.0, size: 9.0, height: 1.4 } // 平台 2
    ];

    const topSurfaceMat = new THREE.MeshStandardMaterial({ // 平台頂面材質
      color: 0xf1f5f9, // 淺白灰石板色
      roughness: 0.78 // 粗糙度
    });

    const stripeSideMat = new THREE.MeshStandardMaterial({ // 平台側面黃黑斜條紋材質
      map: this.stripeTexture, // 套用黃黑斜條紋貼圖
      roughness: 0.52 // 粗糙度
    });

    this.platforms = []; // 儲存平台資料

    for (const item of specs) { // 逐一建立方形平台
      const boxGeo = new THREE.BoxGeometry(item.size, item.height, item.size); // 方形幾何體
      const faceMaterials = [ // 六面材質（右、左、上、下、前、後）
        stripeSideMat, // 右側黃黑斜條紋
        stripeSideMat, // 左側黃黑斜條紋
        topSurfaceMat, // 頂面
        stripeSideMat, // 底面黃黑斜條紋
        stripeSideMat, // 前側黃黑斜條紋
        stripeSideMat // 後側黃黑斜條紋
      ];

      const mesh = new THREE.Mesh(boxGeo, faceMaterials); // 平台網格
      mesh.position.set(item.x, item.height / 2 - 0.6, item.z); // 設定平台位置
      mesh.castShadow = true; // 投射陰影
      mesh.receiveShadow = true; // 接收陰影

      this.scene.add(mesh); // 加入場景
      this.walkableMeshes.push(mesh); // 記錄為可通行地面
      this.platforms.push({ ...item, topY: item.height - 0.6 }); // 儲存平台資訊
    }
  }

  buildBridges() { // 建立連接每塊平台的黃色欄杆橋
    const pairs = [ // 平台連線配對
      [0, 1], // 平台 0 連平台 1
      [1, 2], // 平台 1 連平台 2
      [2, 0] // 平台 2 連平台 0
    ];

    const bridgeFloorMat = new THREE.MeshStandardMaterial({ // 橋面材質
      color: 0xfef08a, // 淡黃色
      roughness: 0.65 // 粗糙度
    });

    const yellowRailMat = new THREE.MeshStandardMaterial({ // 黃色欄杆材質
      color: 0xeab308, // 黃色
      roughness: 0.38, // 粗糙度
      metalness: 0.25 // 金屬感
    });

    const bridgeY = 0.74; // 橋面高度

    for (const [i, j] of pairs) { // 建立每座橋
      const pA = this.platforms[i]; // 起點平台
      const pB = this.platforms[j]; // 終點平台

      const centerA = new THREE.Vector3(pA.x, bridgeY, pA.z); // 起點中心
      const centerB = new THREE.Vector3(pB.x, bridgeY, pB.z); // 終點中心
      const spanVec = new THREE.Vector3().subVectors(centerB, centerA); // 連線向量
      const fullLength = spanVec.length(); // 中心距離

      const insetA = pA.size * 0.42; // 起點內縮量
      const insetB = pB.size * 0.42; // 終點內縮量
      const deckLength = Math.max(2.0, fullLength - insetA - insetB); // 橋身長度

      const dir = spanVec.clone().normalize(); // 方向單位向量
      const startPt = centerA.clone().addScaledVector(dir, insetA); // 橋身起點
      const endPt = centerB.clone().addScaledVector(dir, -insetB); // 橋身終點
      const midPt = new THREE.Vector3().addVectors(startPt, endPt).multiplyScalar(0.5); // 橋身中點
      const heading = Math.atan2(dir.x, dir.z); // 旋轉角度

      const bridgeGroup = new THREE.Group(); // 橋樑群組
      bridgeGroup.position.copy(midPt); // 設定位置
      bridgeGroup.rotation.y = heading; // 設定朝向

      const bridgeWidth = 2.0; // 橋寬
      const deckGeo = new THREE.BoxGeometry(bridgeWidth, 0.2, deckLength); // 橋面方塊
      const deckMesh = new THREE.Mesh(deckGeo, bridgeFloorMat); // 橋面網格
      deckMesh.castShadow = true; // 投射陰影
      deckMesh.receiveShadow = true; // 接收陰影
      bridgeGroup.add(deckMesh); // 加入橋面
      this.walkableMeshes.push(deckMesh); // 橋面也可通行

      const railH = 0.85; // 欄杆高度
      const railX = bridgeWidth / 2 - 0.08; // 欄杆側邊偏移

      for (const side of [-1, 1]) { // 左右兩側黃色欄杆
        const topRailGeo = new THREE.BoxGeometry(0.1, 0.1, deckLength); // 頂部橫桿
        const topRail = new THREE.Mesh(topRailGeo, yellowRailMat); // 頂部橫桿網格
        topRail.position.set(side * railX, railH, 0); // 設定位置
        topRail.castShadow = true; // 投射陰影
        bridgeGroup.add(topRail); // 加入頂部橫桿

        const midRailGeo = new THREE.BoxGeometry(0.08, 0.08, deckLength); // 中層橫桿
        const midRail = new THREE.Mesh(midRailGeo, yellowRailMat); // 中層橫桿網格
        midRail.position.set(side * railX, railH * 0.5, 0); // 設定位置
        midRail.castShadow = true; // 投射陰影
        bridgeGroup.add(midRail); // 加入中層橫桿

        const numPosts = Math.max(2, Math.floor(deckLength / 1.0) + 1); // 立柱數量
        for (let k = 0; k < numPosts; k++) { // 建立圓柱立柱
          const ratio = numPosts === 1 ? 0 : k / (numPosts - 1) - 0.5; // 比例位置
          const zPos = ratio * (deckLength - 0.16); // Z 座標
          const postGeo = new THREE.CylinderGeometry(0.055, 0.055, railH, 8); // 圓柱立柱幾何
          const postMesh = new THREE.Mesh(postGeo, yellowRailMat); // 立柱網格
          postMesh.position.set(side * railX, railH / 2, zPos); // 設定位置
          postMesh.castShadow = true; // 投射陰影
          bridgeGroup.add(postMesh); // 加入立柱
        }
      }

      this.scene.add(bridgeGroup); // 加入場景
    }
  }

  buildHouse(x, z, groundY, wallHex, roofHex, rotY = 0) { // 用方塊與圓柱拼出聖誕小屋並加入不可穿越障礙
    const houseGroup = new THREE.Group(); // 房屋群組
    houseGroup.position.set(x, groundY, z); // 設定位置
    houseGroup.rotation.y = rotY; // 設定旋轉角度

    const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.7 }); // 牆面材質
    const roofMat = new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.6 }); // 屋頂材質
    const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }); // 屋頂積雪材質
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 }); // 房門材質
    const lightMat = new THREE.MeshStandardMaterial({ // 聖誕燈飾發光球體材質
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.7,
      roughness: 0.2
    });

    const wallGeo = new THREE.BoxGeometry(2.3, 1.7, 2.1); // 房屋主體方塊
    const wallMesh = new THREE.Mesh(wallGeo, wallMat); // 牆面網格
    wallMesh.position.y = 0.85; // 貼合地面
    wallMesh.castShadow = true; // 投射陰影
    wallMesh.receiveShadow = true; // 接收陰影
    houseGroup.add(wallMesh); // 加入牆面

    const roofGeo = new THREE.BoxGeometry(2.6, 0.35, 2.4); // 屋頂方塊
    const roofMesh = new THREE.Mesh(roofGeo, roofMat); // 屋頂網格
    roofMesh.position.y = 1.85; // 置於牆面頂端
    roofMesh.castShadow = true; // 投射陰影
    houseGroup.add(roofMesh); // 加入屋頂

    const snowGeo = new THREE.BoxGeometry(2.5, 0.14, 2.3); // 屋頂積雪層方塊
    const snowMesh = new THREE.Mesh(snowGeo, snowCapMat); // 積雪網格
    snowMesh.position.y = 2.06; // 覆蓋屋頂
    snowMesh.castShadow = true; // 投射陰影
    houseGroup.add(snowMesh); // 加入積雪

    const chimneyGeo = new THREE.CylinderGeometry(0.18, 0.2, 0.75, 10); // 圓柱煙囪
    const chimneyMesh = new THREE.Mesh(chimneyGeo, roofMat); // 煙囪網格
    chimneyMesh.position.set(0.75, 2.3, -0.55); // 煙囪位置
    chimneyMesh.castShadow = true; // 投射陰影
    houseGroup.add(chimneyMesh); // 加入煙囪

    const doorGeo = new THREE.BoxGeometry(0.55, 1.05, 0.14); // 房門方塊
    const doorMesh = new THREE.Mesh(doorGeo, doorMat); // 房門網格
    doorMesh.position.set(0, 0.525, 1.08); // 置於前牆
    doorMesh.castShadow = true; // 投射陰影
    houseGroup.add(doorMesh); // 加入房門

    for (let i = -2; i <= 2; i++) { // 在屋簷前方加上聖誕球燈飾
      const bulbGeo = new THREE.SphereGeometry(0.09, 8, 8); // 燈泡球體
      const bulbMesh = new THREE.Mesh(bulbGeo, lightMat); // 燈泡網格
      bulbMesh.position.set(i * 0.52, 1.66, 1.15); // 燈泡位置
      houseGroup.add(bulbMesh); // 加入燈泡
    }

    this.scene.add(houseGroup); // 加入場景
    this.obstacles.push({ x, z, radius: 1.55 }); // 記錄房屋碰撞半徑，玩家不可穿越
  }

  buildChristmasTreeAndGifts(x, z, groundY) { // 建立聖誕樹、彩球、頂星與禮物盒裝飾
    const xmasGroup = new THREE.Group(); // 聖誕裝飾群組
    xmasGroup.position.set(x, groundY, z); // 設定位置

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 }); // 樹幹材質
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 0.7, 8); // 圓柱樹幹
    const trunkMesh = new THREE.Mesh(trunkGeo, trunkMat); // 樹幹網格
    trunkMesh.position.y = 0.35; // 樹幹位置
    trunkMesh.castShadow = true; // 投射陰影
    xmasGroup.add(trunkMesh); // 加入樹幹

    const tierConfigs = [ // 多層多面體樹冠（綠色聖誕樹）
      { r: 1.15, y: 1.15, color: 0x15803d }, // 下層
      { r: 0.85, y: 1.95, color: 0x16a34a }, // 中層
      { r: 0.55, y: 2.65, color: 0x22c55e } // 上層
    ];

    for (const t of tierConfigs) { // 建立多層多面體樹冠
      const tierGeo = new THREE.ConeGeometry(t.r, 1.15, 7); // 七邊圓錐多面體樹冠
      const tierMat = new THREE.MeshStandardMaterial({ color: t.color, roughness: 0.6, flatShading: true }); // 樹冠材質
      const tierMesh = new THREE.Mesh(tierGeo, tierMat); // 樹冠網格
      tierMesh.position.y = t.y; // 設定高度
      tierMesh.castShadow = true; // 投射陰影
      tierMesh.receiveShadow = true; // 接收陰影
      xmasGroup.add(tierMesh); // 加入樹冠
    }

    const starMat = new THREE.MeshStandardMaterial({ // 樹頂星星球體材質
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.85,
      roughness: 0.2
    });
    const starGeo = new THREE.SphereGeometry(0.22, 10, 10); // 頂星發光球體
    const starMesh = new THREE.Mesh(starGeo, starMat); // 頂星網格
    starMesh.position.y = 3.32; // 置於樹頂
    xmasGroup.add(starMesh); // 加入頂星

    const ornColors = [0xef4444, 0xfacc15, 0x38bdf8, 0xf472b6]; // 聖誕彩球顏色
    for (let i = 0; i < 8; i++) { // 環繞聖誕樹掛上球體彩飾
      const ang = (i / 8) * Math.PI * 2; // 環繞角度
      const rad = i % 2 === 0 ? 0.78 : 0.56; // 依層級調整半徑
      const yPos = i % 2 === 0 ? 1.25 : 1.95; // 依層級調整高度
      const ornGeo = new THREE.SphereGeometry(0.11, 8, 8); // 彩球幾何
      const ornMat = new THREE.MeshStandardMaterial({ color: ornColors[i % ornColors.length], roughness: 0.35 }); // 彩球材質
      const ornMesh = new THREE.Mesh(ornGeo, ornMat); // 彩球網格
      ornMesh.position.set(Math.cos(ang) * rad, yPos, Math.sin(ang) * rad); // 彩球位置
      ornMesh.castShadow = true; // 投射陰影
      xmasGroup.add(ornMesh); // 加入彩球
    }

    const giftSpecs = [ // 在聖誕樹旁擺放方塊禮物盒
      { x: 0.95, z: 0.65, size: 0.45, color: 0xef4444 }, // 紅色禮物盒
      { x: -0.9, z: 0.75, size: 0.38, color: 0x3b82f6 }, // 藍色禮物盒
      { x: 0.25, z: 1.1, size: 0.34, color: 0xf59e0b } // 金色禮物盒
    ];

    for (const g of giftSpecs) { // 建立禮物盒方塊
      const gGeo = new THREE.BoxGeometry(g.size, g.size, g.size); // 禮物盒方塊
      const gMat = new THREE.MeshStandardMaterial({ color: g.color, roughness: 0.5 }); // 禮物盒材質
      const gMesh = new THREE.Mesh(gGeo, gMat); // 禮物盒網格
      gMesh.position.set(g.x, g.size / 2, g.z); // 貼合地面
      gMesh.castShadow = true; // 投射陰影
      gMesh.receiveShadow = true; // 接收陰影
      xmasGroup.add(gMesh); // 加入禮物盒
    }

    this.scene.add(xmasGroup); // 加入場景
    this.obstacles.push({ x, z, radius: 1.25 }); // 記錄聖誕樹碰撞半徑，玩家不可穿越
  }

  buildHousesAndChristmasDecorations() { // 在 3 塊平台上配置聖誕房屋與聖誕裝飾
    const p0 = this.platforms[0]; // 平台 0
    const p1 = this.platforms[1]; // 平台 1
    const p2 = this.platforms[2]; // 平台 2

    this.buildHouse(p0.x - 2.6, p0.z - 2.5, p0.topY, 0xfde68a, 0xdc2626, Math.PI / 6); // 平台 0 聖誕小屋
    this.buildChristmasTreeAndGifts(p0.x + 2.7, p0.z - 2.6, p0.topY); // 平台 0 聖誕樹與禮物

    this.buildHouse(p1.x + 2.4, p1.z - 2.3, p1.topY, 0xfecdd3, 0x15803d, -Math.PI / 5); // 平台 1 聖誕小屋
    this.buildChristmasTreeAndGifts(p1.x - 2.4, p1.z - 2.4, p1.topY); // 平台 1 聖誕樹與禮物

    this.buildHouse(p2.x - 2.6, p2.z + 2.4, p2.topY, 0xddd6fe, 0xb91c1c, Math.PI * 0.8); // 平台 2 聖誕小屋
    this.buildChristmasTreeAndGifts(p2.x + 2.6, p2.z + 2.4, p2.topY); // 平台 2 聖誕樹與禮物
  }

  buildPolyTree(x, z, groundY, colors) { // 圓柱樹幹 + 三顆大小不同多面體球拼出多邊形樹
    const treeGroup = new THREE.Group(); // 樹群組
    treeGroup.position.set(x, groundY, z); // 設定位置

    const trunkH = 1.5; // 樹幹高度
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, trunkH, 7); // 圓柱樹幹
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 }); // 樹幹材質
    const trunkMesh = new THREE.Mesh(trunkGeo, trunkMat); // 樹幹網格
    trunkMesh.position.y = trunkH / 2; // 貼合地面
    trunkMesh.castShadow = true; // 投射陰影
    trunkMesh.receiveShadow = true; // 接收陰影
    treeGroup.add(trunkMesh); // 加入樹幹

    const spheres = [ // 三顆大小不同的多面體球
      { r: 0.95, x: 0.0, y: trunkH + 0.58, z: 0.0, c: 0 }, // 大多面體球
      { r: 0.68, x: 0.52, y: trunkH + 0.34, z: 0.32, c: 1 }, // 中多面體球
      { r: 0.50, x: -0.48, y: trunkH + 0.26, z: -0.28, c: 2 } // 小多面體球
    ];

    for (const s of spheres) { // 建立三顆多面體球
      const polyGeo = new THREE.IcosahedronGeometry(s.r, 1); // 多面體球幾何
      const polyMat = new THREE.MeshStandardMaterial({ // 多面體球材質
        color: colors[s.c % colors.length], // 綠色或紫色
        roughness: 0.65, // 粗糙度
        flatShading: true // 平面著色凸顯多邊形
      });
      const sphereMesh = new THREE.Mesh(polyGeo, polyMat); // 樹冠網格
      sphereMesh.position.set(s.x, s.y, s.z); // 設定位置
      sphereMesh.castShadow = true; // 投射陰影
      sphereMesh.receiveShadow = true; // 接收陰影
      treeGroup.add(sphereMesh); // 加入樹群組
    }

    this.scene.add(treeGroup); // 加入場景
    this.obstacles.push({ x, z, radius: 0.85 }); // 記錄多邊形樹碰撞半徑，玩家不可穿越
  }

  buildBench(x, z, groundY, rotY = 0) { // 用方塊與圓柱拼出長椅
    const benchGroup = new THREE.Group(); // 長椅群組
    benchGroup.position.set(x, groundY, z); // 設定位置
    benchGroup.rotation.y = rotY; // 設定旋轉角度

    const plankMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65 }); // 木板材質
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.45 }); // 支架材質

    const seatGeo = new THREE.BoxGeometry(1.85, 0.12, 0.56); // 座面方塊
    const seatMesh = new THREE.Mesh(seatGeo, plankMat); // 座面網格
    seatMesh.position.set(0, 0.46, 0); // 設定位置
    seatMesh.castShadow = true; // 投射陰影
    seatMesh.receiveShadow = true; // 接收陰影
    benchGroup.add(seatMesh); // 加入座面

    const backGeo = new THREE.BoxGeometry(1.85, 0.42, 0.1); // 椅背方塊
    const backMesh = new THREE.Mesh(backGeo, plankMat); // 椅背網格
    backMesh.position.set(0, 0.78, -0.22); // 設定位置
    backMesh.rotation.x = -0.16; // 微幅後傾
    backMesh.castShadow = true; // 投射陰影
    benchGroup.add(backMesh); // 加入椅背

    for (const sideX of [-0.74, 0.74]) { // 左右圓柱椅腳與支架
      const legGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.46, 8); // 椅腳圓柱
      const legMesh = new THREE.Mesh(legGeo, frameMat); // 椅腳網格
      legMesh.position.set(sideX, 0.23, 0); // 設定位置
      legMesh.castShadow = true; // 投射陰影
      benchGroup.add(legMesh); // 加入椅腳

      const postGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.46, 8); // 椅背支架圓柱
      const postMesh = new THREE.Mesh(postGeo, frameMat); // 支架網格
      postMesh.position.set(sideX, 0.76, -0.22); // 設定位置
      postMesh.rotation.x = -0.16; // 配合椅背傾斜
      postMesh.castShadow = true; // 投射陰影
      benchGroup.add(postMesh); // 加入支架
    }

    this.scene.add(benchGroup); // 加入場景
    this.obstacles.push({ x, z, radius: 0.95 }); // 記錄長椅碰撞半徑，玩家不可穿越
  }

  buildStreetLamp(x, z, groundY) { // 用方塊、圓柱與球體拼出路燈
    const lampGroup = new THREE.Group(); // 路燈群組
    lampGroup.position.set(x, groundY, z); // 設定位置

    const metalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 }); // 燈柱金屬材質
    const glowBulbMat = new THREE.MeshStandardMaterial({ // 發光球體燈泡材質
      color: 0xfef9c3,
      emissive: 0xfde047,
      emissiveIntensity: 0.7,
      roughness: 0.2
    });

    const baseGeo = new THREE.BoxGeometry(0.46, 0.16, 0.46); // 底座方塊
    const baseMesh = new THREE.Mesh(baseGeo, metalMat); // 底座網格
    baseMesh.position.y = 0.08; // 設定位置
    baseMesh.castShadow = true; // 投射陰影
    baseMesh.receiveShadow = true; // 接收陰影
    lampGroup.add(baseMesh); // 加入底座

    const poleH = 2.55; // 燈柱高度
    const poleGeo = new THREE.CylinderGeometry(0.06, 0.09, poleH, 10); // 圓柱燈柱
    const poleMesh = new THREE.Mesh(poleGeo, metalMat); // 燈柱網格
    poleMesh.position.y = 0.16 + poleH / 2; // 設定位置
    poleMesh.castShadow = true; // 投射陰影
    lampGroup.add(poleMesh); // 加入燈柱

    const bulbGeo = new THREE.SphereGeometry(0.22, 12, 12); // 球體燈泡
    const bulbMesh = new THREE.Mesh(bulbGeo, glowBulbMat); // 燈泡網格
    bulbMesh.position.y = 0.16 + poleH + 0.12; // 設定位置
    lampGroup.add(bulbMesh); // 加入燈泡

    const capGeo = new THREE.BoxGeometry(0.38, 0.08, 0.38); // 頂蓋方塊
    const capMesh = new THREE.Mesh(capGeo, metalMat); // 頂蓋網格
    capMesh.position.y = 0.16 + poleH + 0.3; // 設定位置
    capMesh.castShadow = true; // 投射陰影
    lampGroup.add(capMesh); // 加入頂蓋

    this.scene.add(lampGroup); // 加入場景
    this.obstacles.push({ x, z, radius: 0.55 }); // 記錄路燈碰撞半徑，玩家不可穿越
  }

  buildTreesAndProps() { // 配置綠色／紫色多面體樹、長椅與路燈
    const greenColors = [0x22c55e, 0x16a34a, 0x4ade80]; // 綠色多面體樹色票
    const purpleColors = [0xa855f7, 0x9333ea, 0xc084fc]; // 紫色多面體樹色票

    const p0 = this.platforms[0]; // 平台 0
    const p1 = this.platforms[1]; // 平台 1
    const p2 = this.platforms[2]; // 平台 2

    this.buildPolyTree(p0.x - 0.5, p0.z - 3.2, p0.topY, greenColors); // 平台 0 綠色多面體樹
    this.buildPolyTree(p0.x + 2.8, p0.z + 0.4, p0.topY, purpleColors); // 平台 0 紫色多面體樹
    this.buildBench(p0.x - 2.6, p0.z + 2.2, p0.topY, Math.PI / 3); // 平台 0 長椅
    this.buildStreetLamp(p0.x + 2.6, p0.z + 2.6, p0.topY); // 平台 0 路燈

    this.buildPolyTree(p1.x + 0.3, p1.z - 3.0, p1.topY, purpleColors); // 平台 1 紫色多面體樹
    this.buildPolyTree(p1.x - 2.7, p1.z + 2.3, p1.topY, greenColors); // 平台 1 綠色多面體樹
    this.buildBench(p1.x + 2.4, p1.z + 2.2, p1.topY, -Math.PI / 4); // 平台 1 長椅
    this.buildStreetLamp(p1.x - 2.5, p1.z - 0.3, p1.topY); // 平台 1 路燈

    this.buildPolyTree(p2.x - 2.8, p2.z - 0.4, p2.topY, greenColors); // 平台 2 綠色多面體樹
    this.buildPolyTree(p2.x + 2.8, p2.z - 0.5, p2.topY, purpleColors); // 平台 2 紫色多面體樹
    this.buildBench(p2.x + 2.4, p2.z - 2.4, p2.topY, Math.PI); // 平台 2 長椅
    this.buildStreetLamp(p2.x - 2.5, p2.z - 2.5, p2.topY); // 平台 2 路燈
  }

  createSnowWandMesh() { // 用圓柱＋冰晶發光球體拼出雪杖模型（供地上拾取與手持攻擊使用）
    const wandGroup = new THREE.Group(); // 雪杖群組

    const shaftMat = new THREE.MeshStandardMaterial({ // 冰藍金屬杖身材質
      color: 0x38bdf8, // 亮冰藍
      roughness: 0.3, // 光澤感
      metalness: 0.45 // 金屬質感
    });
    const orbMat = new THREE.MeshStandardMaterial({ // 杖頂發光冰晶球材質
      color: 0xe0f2fe, // 冰白藍
      emissive: 0x38bdf8, // 發光冰藍
      emissiveIntensity: 0.85, // 發光強度
      roughness: 0.15 // 水晶光澤
    });

    const shaftGeo = new THREE.CylinderGeometry(0.035, 0.045, 0.92, 10); // 圓柱杖身
    const shaftMesh = new THREE.Mesh(shaftGeo, shaftMat); // 杖身網格
    shaftMesh.position.y = 0.46; // 由握把向上延伸
    shaftMesh.castShadow = true; // 投射陰影
    wandGroup.add(shaftMesh); // 加入杖身

    const orbGeo = new THREE.SphereGeometry(0.14, 12, 10); // 頂端冰晶球體
    const orbMesh = new THREE.Mesh(orbGeo, orbMat); // 冰晶球網格
    orbMesh.position.y = 0.98; // 置於杖頂
    wandGroup.add(orbMesh); // 加入冰晶球

    const ringGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.04, 12); // 冰晶外環裝飾
    const ringMesh = new THREE.Mesh(ringGeo, orbMat); // 外環網格
    ringMesh.position.y = 0.98; // 套在冰晶球中段
    wandGroup.add(ringMesh); // 加入外環

    return wandGroup; // 回傳雪杖群組
  }

  buildSnowWandsNearHouses() { // 在各房屋旁邊放置可拾取的雪杖
    const p0 = this.platforms[0]; // 平台 0
    const p1 = this.platforms[1]; // 平台 1
    const p2 = this.platforms[2]; // 平台 2

    const wandSpots = [ // 房屋旁邊的雪杖放置點
      { x: p0.x - 1.0, z: p0.z - 1.5, y: p0.topY }, // 平台 0 房屋旁
      { x: p1.x + 1.0, z: p1.z - 1.1, y: p1.topY }, // 平台 1 房屋旁
      { x: p2.x - 1.1, z: p2.z + 1.1, y: p2.topY } // 平台 2 房屋旁
    ];

    this.snowWands = []; // 清空雪杖陣列
    for (const spot of wandSpots) { // 逐一建立房屋旁的雪杖
      const holder = new THREE.Group(); // 外層定位群組
      holder.position.set(spot.x, spot.y + 0.15, spot.z); // 放置於房屋旁

      const wandMesh = this.createSnowWandMesh(); // 建立雪杖模型
      wandMesh.rotation.z = 0.35; // 微微斜立
      holder.add(wandMesh); // 加入雪杖模型

      const padGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.03, 16); // 冰藍光圈底座
      const padMat = new THREE.MeshStandardMaterial({ // 光圈材質
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.6,
        transparent: true,
        opacity: 0.65
      });
      const padMesh = new THREE.Mesh(padGeo, padMat); // 光圈網格
      padMesh.position.y = -0.12; // 貼近平台表面
      holder.add(padMesh); // 加入底座光圈

      this.scene.add(holder); // 加入場景
      this.snowWands.push({ // 存入雪杖清單
        group: holder,
        wandMesh,
        x: spot.x,
        z: spot.z,
        picked: false
      });
    }
  }

  createCandyMesh(x, z, groundY, isPoison) { // 建立聖誕糖果模型（正常糖果與毒糖果外觀一致以製造驚喜）
    const candyGroup = new THREE.Group(); // 聖誕糖果群組
    candyGroup.position.set(x, groundY + 0.55, z); // 設定糖果初始懸浮位置

    const redMat = new THREE.MeshStandardMaterial({ // 聖誕紅糖果材質
      color: 0xef4444, // 亮紅色
      emissive: 0xdc2626, // 微發光
      emissiveIntensity: 0.35, // 發光強度
      roughness: 0.25 // 光滑糖衣質感
    });
    const whiteMat = new THREE.MeshStandardMaterial({ // 雪白糖果材質
      color: 0xffffff, // 純白色
      emissive: 0xfef9c3, // 暖白微光
      emissiveIntensity: 0.25, // 發光強度
      roughness: 0.25 // 光滑糖衣質感
    });
    const ringMat = new THREE.MeshStandardMaterial({ // 地面金色光圈提示材質
      color: 0xfacc15, // 金黃色
      emissive: 0xeab308, // 發光金黃
      emissiveIntensity: 0.5, // 發光強度
      transparent: true, // 透明
      opacity: 0.65 // 半透明光環
    });

    const bodyTilt = new THREE.Group(); // 傾斜糖果本體群組
    bodyTilt.rotation.z = 0.35; // 微微傾斜呈現糖果造型

    const segCount = 5; // 紅白相間圓柱節數
    const segH = 0.14; // 每節圓柱高度
    for (let i = 0; i < segCount; i++) { // 交錯疊出紅白條紋圓柱糖身
      const segGeo = new THREE.CylinderGeometry(0.11, 0.11, segH, 12); // 圓柱糖節
      const segMesh = new THREE.Mesh(segGeo, i % 2 === 0 ? redMat : whiteMat); // 紅白交替材質
      segMesh.position.y = (i - (segCount - 1) / 2) * segH; // 垂直排列
      segMesh.castShadow = true; // 投射陰影
      bodyTilt.add(segMesh); // 加入糖身
    }

    const capGeo = new THREE.SphereGeometry(0.11, 12, 10); // 兩端圓潤糖果球帽
    const topCap = new THREE.Mesh(capGeo, redMat); // 上端球體
    topCap.position.y = (segCount * segH) / 2; // 移至頂端
    bodyTilt.add(topCap); // 加入上端

    const botCap = new THREE.Mesh(capGeo, redMat); // 下端球體
    botCap.position.y = -(segCount * segH) / 2; // 移至底端
    bodyTilt.add(botCap); // 加入下端

    const wrapGeo = new THREE.SphereGeometry(0.16, 12, 10); // 中央透明糖果球飾
    const wrapMesh = new THREE.Mesh(wrapGeo, whiteMat); // 中央白球
    wrapMesh.scale.set(1.15, 0.75, 1.15); // 略微壓扁成糖果造型
    bodyTilt.add(wrapMesh); // 加入中央糖飾

    candyGroup.add(bodyTilt); // 加入傾斜糖果本體

    const markerGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.03, 18); // 地面提示圓盤
    const markerMesh = new THREE.Mesh(markerGeo, ringMat); // 提示圓盤網格
    markerMesh.position.y = -0.52; // 貼近平台表面
    candyGroup.add(markerMesh); // 加入地面提示圓盤

    this.scene.add(candyGroup); // 加入場景
    return { // 回傳聖誕糖果資料物件
      group: candyGroup,
      bodyTilt,
      x,
      z,
      baseY: groundY + 0.55,
      isPoison, // 是否為會召喚雪怪的毒糖果
      collected: false
    };
  }

  buildChristmasCandies() { // 在 3 塊方形平台各處分布 7 顆聖誕糖果（其中 5 顆正常、2 顆機率性毒糖果）
    const p0 = this.platforms[0]; // 平台 0
    const p1 = this.platforms[1]; // 平台 1
    const p2 = this.platforms[2]; // 平台 2

    const spots = [ // 7 個分布於各平台的糖果座標
      { x: p0.x - 0.4, z: p0.z + 0.3, y: p0.topY }, // 平台 0 中央偏南
      { x: p0.x + 1.2, z: p0.z - 2.3, y: p0.topY }, // 平台 0 聖誕樹旁
      { x: p0.x - 0.8, z: p0.z + 2.5, y: p0.topY }, // 平台 0 南側空地
      { x: p1.x - 0.3, z: p1.z + 0.5, y: p1.topY }, // 平台 1 中央空地
      { x: p1.x + 1.8, z: p1.z + 0.4, y: p1.topY }, // 平台 1 小屋前側
      { x: p2.x - 0.8, z: p2.z - 1.4, y: p2.topY }, // 平台 2 西北側
      { x: p2.x + 1.1, z: p2.z - 1.3, y: p2.topY } // 平台 2 東北側
    ];

    const poisonFlags = [false, false, false, false, false, true, true]; // 確保至少 5 顆正常糖果 + 2 顆毒糖果
    for (let i = poisonFlags.length - 1; i > 0; i--) { // 隨機洗牌毒糖果位置，讓每次開局機率不同
      const j = Math.floor(Math.random() * (i + 1)); // 隨機索引
      const tmp = poisonFlags[i]; // 交換元素
      poisonFlags[i] = poisonFlags[j];
      poisonFlags[j] = tmp;
    }

    this.candies = []; // 清空糖果陣列
    for (let i = 0; i < spots.length; i++) { // 逐一建立糖果
      const loc = spots[i]; // 取得位置
      const candyObj = this.createCandyMesh(loc.x, loc.z, loc.y, poisonFlags[i]); // 建立糖果
      this.candies.push(candyObj); // 存入清單
    }
  }

  buildSnowfall() { // 建立下雪粒子系統
    const snowCount = 900; // 雪花粒子總數
    const positions = new Float32Array(snowCount * 3); // 儲存每片雪花的 X, Y, Z 座標
    this.snowVelocities = new Float32Array(snowCount); // 儲存每片雪花下落速度

    for (let i = 0; i < snowCount; i++) { // 初始化雪花隨機分布於場景上方
      positions[i * 3] = (Math.random() - 0.5) * 44; // 隨機 X 座標
      positions[i * 3 + 1] = Math.random() * 24 + 1; // 隨機 Y 高度（1 到 25）
      positions[i * 3 + 2] = (Math.random() - 0.5) * 44; // 隨機 Z 座標
      this.snowVelocities[i] = 1.6 + Math.random() * 2.2; // 隨機下落速度
    }

    const snowGeo = new THREE.BufferGeometry(); // 建立雪花緩衝幾何體
    snowGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3)); // 綁定頂點位置屬性

    const snowMat = new THREE.PointsMaterial({ // 建立白色雪花點材質
      color: 0xffffff, // 純白雪花
      size: 0.22, // 雪花大小
      transparent: true, // 啟用透明
      opacity: 0.9 // 不透明度
    });

    this.snowPoints = new THREE.Points(snowGeo, snowMat); // 建立雪花粒子網格
    this.scene.add(this.snowPoints); // 加入場景
  }

  buildCuteCharacterModel(options) { // 建立球形大頭 + 膠囊身體與四肢（含華麗愛紗公主服裝造型）
    const root = new THREE.Group(); // 角色總群組

    const isElsaOutfit = options.shirtColor === 'ELSA_PRINCESS'; // 判斷是否為華麗愛紗公主隱藏服裝
    const effectiveShirtHex = isElsaOutfit ? 0x38bdf8 : options.shirtColor; // 愛紗服裝使用閃耀冰藍主色
    const effectiveHairHex = isElsaOutfit ? 0xfef08a : options.hairColor; // 愛紗服裝搭配白金淡金長髮
    const trimHex = isElsaOutfit ? 0xe0f2fe : (options.limbColor || 0x334155); // 愛紗服裝搭配冰晶白手臂

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.55 }); // 膚色材質
    const shirtMat = new THREE.MeshStandardMaterial({ // 上衣／禮服材質
      color: effectiveShirtHex,
      emissive: isElsaOutfit ? 0x0284c7 : 0x000000, // 愛紗禮服帶冰藍微光
      emissiveIntensity: isElsaOutfit ? 0.25 : 0,
      roughness: isElsaOutfit ? 0.3 : 0.55
    });
    const hairMat = new THREE.MeshStandardMaterial({ color: effectiveHairHex, roughness: 0.55 }); // 頭髮材質
    const limbMat = new THREE.MeshStandardMaterial({ color: trimHex, roughness: 0.5 }); // 四肢膠囊材質

    const headRadius = 0.34; // 球形大頭半徑
    const bodyTotalHeight = headRadius * 1.5; // 頭身比約 1 : 1.5 的身體高度

    let bodyBaseY = 0.52; // 角色軀幹基準高度

    if (options.isCyclist) { // 騎腳踏車公仔：建立車架、前後輪與把手
      const bikeMat = new THREE.MeshStandardMaterial({ color: options.bikeColor || 0xef4444, roughness: 0.4, metalness: 0.4 }); // 車架材質
      const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 }); // 輪胎材質

      const wheelR = 0.32; // 車輪半徑
      const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.08, 12); // 圓柱車輪
      wheelGeo.rotateZ(Math.PI / 2); // 轉為直立車輪

      const frontWheel = new THREE.Mesh(wheelGeo, tireMat); // 前輪
      frontWheel.position.set(0, wheelR, 0.62); // 前輪位置
      frontWheel.castShadow = true; // 投射陰影
      root.add(frontWheel); // 加入前輪

      const rearWheel = new THREE.Mesh(wheelGeo, tireMat); // 後輪
      rearWheel.position.set(0, wheelR, -0.62); // 後輪位置
      rearWheel.castShadow = true; // 投射陰影
      root.add(rearWheel); // 加入後輪

      const frameGeo = new THREE.BoxGeometry(0.1, 0.12, 1.2); // 車架方塊
      const frameMesh = new THREE.Mesh(frameGeo, bikeMat); // 車架網格
      frameMesh.position.set(0, 0.52, 0); // 車架位置
      frameMesh.castShadow = true; // 投射陰影
      root.add(frameMesh); // 加入車架

      const handleGeo = new THREE.BoxGeometry(0.54, 0.06, 0.06); // 車頭把手
      const handleMesh = new THREE.Mesh(handleGeo, bikeMat); // 把手網格
      handleMesh.position.set(0, 0.86, 0.52); // 把手位置
      handleMesh.castShadow = true; // 投射陰影
      root.add(handleMesh); // 加入把手

      bodyBaseY = 0.72; // 坐在座墊上的高度
    }

    const bodyMesh = this.createCapsuleMesh(0.16, Math.max(0.16, bodyTotalHeight - 0.32), shirtMat, 10); // 膠囊身體
    bodyMesh.position.set(0, bodyBaseY + bodyTotalHeight * 0.5, 0); // 設定身體位置
    root.add(bodyMesh); // 加入身體

    if (isElsaOutfit) { // 華麗愛紗公主服裝專屬細節：冰晶蓬裙、閃亮冰紗披風與胸前冰鑽
      const gownMat = new THREE.MeshStandardMaterial({ // 華麗漸層冰藍禮服裙擺材質
        color: 0x7dd3fc,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.28,
        roughness: 0.25
      });
      const gownGeo = new THREE.CylinderGeometry(0.18, 0.42, 0.52, 16); // 圓錐華麗長裙裙擺
      const gownMesh = new THREE.Mesh(gownGeo, gownMat); // 長裙網格
      gownMesh.position.set(0, bodyBaseY + 0.08, 0); // 覆蓋下半身形成公主長裙
      gownMesh.castShadow = true; // 投射陰影
      root.add(gownMesh); // 加入長裙

      const capeMat = new THREE.MeshStandardMaterial({ // 半透明雪花冰紗披風材質
        color: 0xe0f2fe,
        emissive: 0x7dd3fc,
        emissiveIntensity: 0.35,
        roughness: 0.2,
        transparent: true,
        opacity: 0.82
      });
      const capeGeo = new THREE.BoxGeometry(0.56, 0.78, 0.04); // 飄逸冰紗披風薄片
      const capeMesh = new THREE.Mesh(capeGeo, capeMat); // 披風網格
      capeMesh.position.set(0, bodyBaseY + 0.14, -0.24); // 垂掛於背部後方
      capeMesh.rotation.x = 0.32; // 向後飄逸傾斜
      capeMesh.castShadow = true; // 投射陰影
      root.add(capeMesh); // 加入披風

      const gemGeo = new THREE.SphereGeometry(0.06, 10, 10); // 胸前閃耀冰晶寶石
      const gemMesh = new THREE.Mesh(gemGeo, new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.9
      }));
      gemMesh.position.set(0, bodyBaseY + bodyTotalHeight * 0.65, 0.16); // 鑲嵌於胸前
      root.add(gemMesh); // 加入冰晶寶石
    }

    if (options.hasBackpack && !isElsaOutfit) { // 一般服裝背背包（愛紗禮服改以華麗披風呈現避免遮擋）
      const packMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.7 }); // 背包材質
      const packGeo = new THREE.BoxGeometry(0.28, 0.32, 0.15); // 背包方塊
      const packMesh = new THREE.Mesh(packGeo, packMat); // 背包網格
      packMesh.position.set(0, bodyBaseY + bodyTotalHeight * 0.55, -0.22); // 貼於背部後方
      packMesh.castShadow = true; // 投射陰影
      root.add(packMesh); // 加入背包
    }

    const shoulderY = bodyBaseY + bodyTotalHeight * 0.85; // 肩膀樞紐高度

    const leftArmPivot = new THREE.Group(); // 左臂肩膀樞紐
    leftArmPivot.position.set(-0.23, shoulderY, 0); // 左肩位置
    const leftArmMesh = this.createCapsuleMesh(0.06, 0.16, limbMat, 8); // 左臂膠囊
    leftArmMesh.position.y = -0.14; // 向下延伸
    leftArmPivot.add(leftArmMesh); // 加入左臂
    root.add(leftArmPivot); // 加入左肩樞紐

    const rightArmPivot = new THREE.Group(); // 右臂肩膀樞紐
    rightArmPivot.position.set(0.23, shoulderY, 0); // 右肩位置
    const rightArmMesh = this.createCapsuleMesh(0.06, 0.16, limbMat, 8); // 右臂膠囊
    rightArmMesh.position.y = -0.14; // 向下延伸
    rightArmPivot.add(rightArmMesh); // 加入右臂

    let heldWandMesh = null; // 手持雪杖參考
    if (options.hasSnowWand && !isElsaOutfit) { // 若已拾取房屋旁的雪杖，握在右手上
      heldWandMesh = this.createSnowWandMesh(); // 建立手持雪杖模型
      heldWandMesh.scale.setScalar(0.85); // 調整為適合手持的比例
      heldWandMesh.position.set(0, -0.24, 0.08); // 握在右手末端
      heldWandMesh.rotation.x = Math.PI * 0.35; // 向前傾斜指向前方
      rightArmPivot.add(heldWandMesh); // 綁定於右手樞紐隨手擺動
    }

    root.add(rightArmPivot); // 加入右肩樞紐

    const hipY = bodyBaseY + 0.04; // 髖部樞紐高度

    const leftLegPivot = new THREE.Group(); // 左腿髖部樞紐
    leftLegPivot.position.set(-0.11, hipY, 0); // 左腿位置
    const leftLegMesh = this.createCapsuleMesh(0.065, 0.18, limbMat, 8); // 左腿膠囊
    leftLegMesh.position.y = -0.15; // 向下延伸
    leftLegPivot.add(leftLegMesh); // 加入左腿
    root.add(leftLegPivot); // 加入左腿樞紐

    const rightLegPivot = new THREE.Group(); // 右腿髖部樞紐
    rightLegPivot.position.set(0.11, hipY, 0); // 右腿位置
    const rightLegMesh = this.createCapsuleMesh(0.065, 0.18, limbMat, 8); // 右腿膠囊
    rightLegMesh.position.y = -0.15; // 向下延伸
    rightLegPivot.add(rightLegMesh); // 加入右腿
    root.add(rightLegPivot); // 加入右腿樞紐

    const headGroup = new THREE.Group(); // 頭部群組
    headGroup.position.set(0, bodyBaseY + bodyTotalHeight + headRadius * 0.72, 0); // 置於膠囊身體上方

    const headGeo = new THREE.SphereGeometry(headRadius, 16, 14); // 球形大頭
    const headMesh = new THREE.Mesh(headGeo, skinMat); // 頭部網格
    headMesh.castShadow = true; // 投射陰影
    headGroup.add(headMesh); // 加入球形頭

    const hairGeo = new THREE.SphereGeometry(headRadius * 1.03, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.55); // 頭髮半球
    const hairMesh = new THREE.Mesh(hairGeo, hairMat); // 頭髮網格
    hairMesh.position.y = 0.03; // 蓋在頭頂
    hairMesh.rotation.x = -0.25; // 微後傾
    hairMesh.castShadow = true; // 投射陰影
    headGroup.add(hairMesh); // 加入頭髮

    if (isElsaOutfit) { // 愛紗公主金色側長辮與冰晶皇冠
      const braidMesh = this.createCapsuleMesh(0.075, 0.42, hairMat, 8); // 金色長辮膠囊
      braidMesh.position.set(0.18, -0.26, -0.16); // 垂落於右肩側後方
      braidMesh.rotation.z = -0.18; // 自然微斜
      headGroup.add(braidMesh); // 加入長辮

      const crownMat = new THREE.MeshStandardMaterial({ // 冰晶皇冠材質
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.75,
        roughness: 0.15
      });
      const crownRingGeo = new THREE.CylinderGeometry(headRadius * 0.62, headRadius * 0.68, 0.12, 12); // 皇冠底座圓環
      const crownRing = new THREE.Mesh(crownRingGeo, crownMat); // 皇冠圓環網格
      crownRing.position.y = headRadius * 0.96; // 戴在頭頂
      headGroup.add(crownRing); // 加入皇冠

      const crownPeakGeo = new THREE.ConeGeometry(0.1, 0.22, 6); // 皇冠中央冰晶尖峰
      const crownPeak = new THREE.Mesh(crownPeakGeo, crownMat); // 尖峰網格
      crownPeak.position.set(0, headRadius * 1.15, 0.12); // 位於皇冠前中央
      headGroup.add(crownPeak); // 加入皇冠尖峰
    } else if (options.hasHat) { // 一般服裝帽子
      const hatMat = new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.5 }); // 帽身材質
      const crownGeo = new THREE.CylinderGeometry(headRadius * 0.45, headRadius * 0.72, 0.24, 12); // 圓柱帽身
      const crownMesh = new THREE.Mesh(crownGeo, hatMat); // 帽身網格
      crownMesh.position.y = headRadius * 0.96; // 帽身位置
      crownMesh.castShadow = true; // 投射陰影
      headGroup.add(crownMesh); // 加入帽身

      const brimGeo = new THREE.CylinderGeometry(headRadius * 1.05, headRadius * 1.05, 0.06, 14); // 帽簷
      const brimMesh = new THREE.Mesh(brimGeo, hatMat); // 帽簷網格
      brimMesh.position.y = headRadius * 0.84; // 帽簷位置
      brimMesh.castShadow = true; // 投射陰影
      headGroup.add(brimMesh); // 加入帽簷
    }

    root.add(headGroup); // 加入頭部群組

    let petGroup = null; // 寵物群組參考
    if (options.hasPet) { // 若帶寵物，建立球頭＋膠囊身體小寵物（愛紗狀態下化為雪白冰晶小精靈）
      petGroup = new THREE.Group(); // 寵物群組
      const petMat = new THREE.MeshStandardMaterial({
        color: isElsaOutfit ? 0xe0f2fe : 0xfb923c, // 愛紗狀態下寵物變為雪白冰精靈
        emissive: isElsaOutfit ? 0x38bdf8 : 0x000000,
        emissiveIntensity: isElsaOutfit ? 0.25 : 0,
        roughness: 0.5
      });
      const petBody = this.createCapsuleMesh(0.085, 0.12, petMat, 8); // 寵物膠囊身體
      petBody.rotation.x = Math.PI / 2; // 水平方向
      petBody.position.y = 0.14; // 高度
      petGroup.add(petBody); // 加入寵物身體

      const petHeadGeo = new THREE.SphereGeometry(0.13, 12, 10); // 寵物球形頭
      const petHead = new THREE.Mesh(petHeadGeo, petMat); // 寵物頭部網格
      petHead.position.set(0, 0.23, 0.12); // 前方位置
      petHead.castShadow = true; // 投射陰影
      petGroup.add(petHead); // 加入寵物頭

      this.scene.add(petGroup); // 加入場景
    }

    if (options.isCyclist) { // 騎腳踏車時雙手往前握把手
      leftArmPivot.rotation.x = -1.05; // 左手往前握把手
      rightArmPivot.rotation.x = -1.05; // 右手往前握把手
    }

    return { // 回傳模型與各關節參考
      root,
      leftArmPivot,
      rightArmPivot,
      leftLegPivot,
      rightLegPivot,
      petGroup,
      heldWandMesh,
      isCyclist: options.isCyclist
    };
  }

  buildYetiModel() { // 用球體、圓柱與膠囊拼出追擊玩家的雪怪模型
    const yetiRoot = new THREE.Group(); // 雪怪總群組

    const furMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 }); // 雪白毛皮材質
    const faceMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.6 }); // 冰藍臉部材質
    const eyeMat = new THREE.MeshStandardMaterial({ // 紅光眼睛材質
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.9
    });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5 }); // 深灰角材質

    const torso = this.createCapsuleMesh(0.42, 0.55, furMat, 12); // 壯碩雪怪膠囊軀幹
    torso.position.y = 0.95; // 軀幹高度
    yetiRoot.add(torso); // 加入軀幹

    const headGeo = new THREE.SphereGeometry(0.38, 16, 14); // 雪怪大頭球體
    const headMesh = new THREE.Mesh(headGeo, furMat); // 頭部網格
    headMesh.position.set(0, 1.66, 0.05); // 頭部位置
    headMesh.castShadow = true; // 投射陰影
    yetiRoot.add(headMesh); // 加入頭部

    const faceGeo = new THREE.SphereGeometry(0.28, 14, 12); // 冰藍臉龐
    const faceMesh = new THREE.Mesh(faceGeo, faceMat); // 臉部網格
    faceMesh.position.set(0, 1.63, 0.22); // 略微前突
    yetiRoot.add(faceMesh); // 加入臉部

    for (const side of [-1, 1]) { // 雙眼與頭角
      const eyeGeo = new THREE.SphereGeometry(0.055, 8, 8); // 眼睛球體
      const eyeMesh = new THREE.Mesh(eyeGeo, eyeMat); // 眼睛網格
      eyeMesh.position.set(side * 0.11, 1.68, 0.46); // 眼睛位置
      yetiRoot.add(eyeMesh); // 加入眼睛

      const hornGeo = new THREE.ConeGeometry(0.08, 0.28, 8); // 頭頂尖角
      const hornMesh = new THREE.Mesh(hornGeo, hornMat); // 頭角網格
      hornMesh.position.set(side * 0.24, 1.98, 0); // 頭頂兩側
      hornMesh.rotation.z = -side * 0.35; // 向外傾斜
      yetiRoot.add(hornMesh); // 加入頭角
    }

    const leftArmPivot = new THREE.Group(); // 左粗臂樞紐
    leftArmPivot.position.set(-0.52, 1.32, 0); // 左肩位置
    const leftArm = this.createCapsuleMesh(0.14, 0.45, furMat, 10); // 左臂膠囊
    leftArm.position.y = -0.26; // 向下延伸
    leftArmPivot.add(leftArm); // 加入左臂
    yetiRoot.add(leftArmPivot); // 加入左肩樞紐

    const rightArmPivot = new THREE.Group(); // 右粗臂樞紐
    rightArmPivot.position.set(0.52, 1.32, 0); // 右肩位置
    const rightArm = this.createCapsuleMesh(0.14, 0.45, furMat, 10); // 右臂膠囊
    rightArm.position.y = -0.26; // 向下延伸
    rightArmPivot.add(rightArm); // 加入右臂
    yetiRoot.add(rightArmPivot); // 加入右肩樞紐

    const leftLegPivot = new THREE.Group(); // 左腿樞紐
    leftLegPivot.position.set(-0.22, 0.52, 0); // 左髖位置
    const leftLeg = this.createCapsuleMesh(0.15, 0.26, furMat, 10); // 左腿膠囊
    leftLeg.position.y = -0.2; // 向下延伸
    leftLegPivot.add(leftLeg); // 加入左腿
    yetiRoot.add(leftLegPivot); // 加入左腿樞紐

    const rightLegPivot = new THREE.Group(); // 右腿樞紐
    rightLegPivot.position.set(0.22, 0.52, 0); // 右髖位置
    const rightLeg = this.createCapsuleMesh(0.15, 0.26, furMat, 10); // 右腿膠囊
    rightLeg.position.y = -0.2; // 向下延伸
    rightLegPivot.add(rightLeg); // 加入右腿
    yetiRoot.add(rightLegPivot); // 加入右腿樞紐

    return { // 回傳雪怪模型與關節參考
      root: yetiRoot,
      leftArmPivot,
      rightArmPivot,
      leftLegPivot,
      rightLegPivot
    };
  }

  spawnYetiChaser(nearX, nearZ) { // 吃到毒糖果時在附近安全地面召喚雪怪追擊玩家
    let spawnX = nearX + 2.4; // 預設在糖果旁偏移 2.4 單位
    let spawnZ = nearZ + 2.0; // Z 軸偏移
    let spawnY = this.isPointOnWalkableSurface(spawnX, spawnZ); // 檢查是否為可通行地面

    if (spawnY === null) { // 若偏移點在水面上，改找其他方向或平台中心
      const candidates = [
        { x: nearX - 2.4, z: nearZ - 2.0 },
        { x: nearX + 2.2, z: nearZ - 2.2 },
        { x: nearX - 2.2, z: nearZ + 2.2 },
        { x: this.platforms[0].x, z: this.platforms[0].z }
      ];
      for (const c of candidates) { // 尋找合法可站立點
        const yVal = this.isPointOnWalkableSurface(c.x, c.z); // 檢查地面高度
        if (yVal !== null) { // 找到合法地面
          spawnX = c.x;
          spawnZ = c.z;
          spawnY = yVal;
          break;
        }
      }
    }

    const yetiModel = this.buildYetiModel(); // 建立雪怪模型
    yetiModel.root.position.set(spawnX, spawnY || 0.8, spawnZ); // 設定出生位置
    this.scene.add(yetiModel.root); // 加入場景

    this.yetis.push({ // 將雪怪加入追擊清單（滿血 5 滴，打 5 次死掉）
      ...yetiModel,
      hp: 5, // 目前血量 5
      maxHp: 5, // 最大血量 5
      hitFlashTimer: 0, // 受擊閃紅或擊退計時
      phase: Math.random() * Math.PI * 2 // 擺動相位
    });

    if (typeof this.onNotifyEvent === 'function') { // 顯示警告橫幅
      const tip = this.hasUnlockedElsaOutfit
        ? '⚠️ 吃到毒糖果！雪怪出現追擊！按【空白鍵】噴雪打 5 次擊倒它！'
        : (this.playerHasSnowWand
          ? '⚠️ 吃到毒糖果！雪怪出現追擊！按【空白鍵】揮動雪杖打 5 次擊倒它！'
          : '⚠️ 吃到毒糖果！雪怪出現追擊！快去【房屋旁邊拿雪杖】按空白鍵反擊！');
      this.onNotifyEvent(tip, '#dc2626', 5.0); // 紅色警告橫幅
    }
  }

  buildNpcCharacters() { // 建立多位走路與騎腳踏車的路人，走到一點就換下一點
    const p0 = this.platforms[0]; // 平台 0
    const p1 = this.platforms[1]; // 平台 1
    const p2 = this.platforms[2]; // 平台 2
    const y = p0.topY; // 平台頂面高度

    const npcSpecs = [ // NPC 路人設定與多點路徑
      {
        shirtColor: '#38bdf8',
        hairColor: '#1e293b',
        limbColor: 0x1d4ed8,
        hasHat: true,
        hasBackpack: true,
        hasPet: false,
        isCyclist: false,
        speed: 1.5,
        waypoints: [
          new THREE.Vector3(p0.x - 1.2, y, p0.z + 0.8),
          new THREE.Vector3(p1.x - 1.2, y, p1.z - 0.4),
          new THREE.Vector3(p2.x + 0.8, y, p2.z + 0.4)
        ]
      },
      {
        shirtColor: '#f472b6',
        hairColor: '#78350f',
        limbColor: 0x334155,
        hasHat: false,
        hasBackpack: false,
        hasPet: true,
        isCyclist: false,
        speed: 1.35,
        waypoints: [
          new THREE.Vector3(p2.x - 0.8, y, p2.z - 0.6),
          new THREE.Vector3(p0.x + 1.0, y, p0.z + 1.2),
          new THREE.Vector3(p1.x + 0.6, y, p1.z + 0.9)
        ]
      },
      {
        shirtColor: '#4ade80',
        hairColor: '#d97706',
        limbColor: 0x0f172a,
        hasHat: true,
        hasBackpack: false,
        hasPet: false,
        isCyclist: true,
        bikeColor: 0xef4444,
        speed: 2.8,
        waypoints: [
          new THREE.Vector3(p1.x - 0.5, y, p1.z - 0.2),
          new THREE.Vector3(p2.x + 0.5, y, p2.z - 0.3),
          new THREE.Vector3(p0.x + 0.8, y, p0.z - 0.4)
        ]
      },
      {
        shirtColor: '#c084fc',
        hairColor: '#7e22ce',
        limbColor: 0x374151,
        hasHat: false,
        hasBackpack: true,
        hasPet: true,
        isCyclist: true,
        bikeColor: 0x0ea5e9,
        speed: 2.6,
        waypoints: [
          new THREE.Vector3(p0.x + 1.3, y, p0.z + 0.8),
          new THREE.Vector3(p2.x - 1.0, y, p2.z + 1.2),
          new THREE.Vector3(p1.x + 0.8, y, p1.z - 0.8)
        ]
      }
    ];

    for (let i = 0; i < npcSpecs.length; i++) { // 建立每位 NPC 路人
      const cfg = npcSpecs[i]; // 取得設定
      const charParts = this.buildCuteCharacterModel(cfg); // 建立模型
      charParts.root.position.copy(cfg.waypoints[0]); // 置於起點
      this.scene.add(charParts.root); // 加入場景

      if (charParts.petGroup) { // 若帶寵物，設定初始位置
        charParts.petGroup.position.set(cfg.waypoints[0].x - 0.45, y, cfg.waypoints[0].z - 0.45);
      }

      this.characters.push({ // 存入 NPC 陣列
        ...charParts,
        waypoints: cfg.waypoints,
        currentWpIdx: 0,
        progress: (i * 0.22) % 1,
        speed: cfg.speed,
        phase: i * 1.5
      });
    }
  }

  buildPlayerCharacter() { // 建立可由玩家控制的球頭膠囊角色
    const p2 = this.platforms[2]; // 初始站在前方平台 2
    const startX = p2.x; // 初始 X
    const startZ = p2.z + 0.9; // 初始 Z
    const startY = p2.topY; // 平台頂面高度

    this.playerParts = this.buildCuteCharacterModel({ // 建立玩家模型
      ...this.playerOptions,
      hasSnowWand: this.playerHasSnowWand,
      isCyclist: false
    });
    this.playerParts.root.position.set(startX, startY, startZ); // 設定初始位置
    this.scene.add(this.playerParts.root); // 加入場景

    if (this.playerParts.petGroup) { // 若初始帶寵物，放置於玩家後方
      this.playerParts.petGroup.position.set(startX - 0.4, startY, startZ - 0.4);
    }

    this.playerTarget = new THREE.Vector3(startX, startY, startZ); // 玩家移動目標點
    this.playerWalkPhase = 0; // 玩家走路／奔跑擺動相位
  }

  configurePlayer(opts) { // 依開始介面或解鎖狀態重建玩家模型與暱稱
    this.playerNickname = opts.nickname; // 更新暱稱
    this.playerOptions = { // 更新外觀選項
      shirtColor: opts.shirtColor,
      hairColor: opts.hairColor,
      hasHat: opts.hasHat,
      hasBackpack: opts.hasBackpack,
      hasPet: opts.hasPet
    };

    const prevPos = this.playerParts ? this.playerParts.root.position.clone() : new THREE.Vector3(0.5, 0.8, 8.9); // 保留目前位置
    const prevRotY = this.playerParts ? this.playerParts.root.rotation.y : 0; // 保留目前朝向
    if (this.playerParts) { // 移除舊玩家模型與舊寵物
      this.scene.remove(this.playerParts.root);
      if (this.playerParts.petGroup) {
        this.scene.remove(this.playerParts.petGroup);
      }
    }

    this.playerParts = this.buildCuteCharacterModel({ // 依新設定建立玩家模型
      ...this.playerOptions,
      hasSnowWand: this.playerHasSnowWand,
      isCyclist: false
    });
    this.playerParts.root.position.copy(prevPos); // 放回目前位置
    this.playerParts.root.rotation.y = prevRotY; // 還原朝向
    this.scene.add(this.playerParts.root); // 加入場景

    if (this.playerParts.petGroup) { // 若新設定帶寵物
      this.playerParts.petGroup.position.set(prevPos.x - 0.4, prevPos.y, prevPos.z - 0.4);
    }

    this.playerTarget.copy(prevPos); // 重置目標點為目前位置
  }

  unlockElsaPrincessOutfit() { // 集滿 5 顆正常聖誕糖果時自動解鎖【華麗的愛紗公主服裝】
    if (this.hasUnlockedElsaOutfit) return; // 避免重複執行
    this.hasUnlockedElsaOutfit = true; // 標記已解鎖愛紗公主服裝
    const currentTarget = this.playerTarget.clone(); // 保留玩家原本目標點
    this.configurePlayer({ // 換上華麗的愛紗公主服裝
      nickname: this.playerNickname,
      shirtColor: 'ELSA_PRINCESS', // 華麗愛紗公主冰藍禮服代碼
      hairColor: '#fef08a', // 白金淡金長辮
      hasHat: true,
      hasBackpack: this.playerOptions.hasBackpack,
      hasPet: this.playerOptions.hasPet
    });
    this.playerTarget.copy(currentTarget); // 還原移動目標點

    if (typeof this.onNotifyEvent === 'function') { // 跳出解鎖愛紗服裝通知橫幅
      this.onNotifyEvent('👑 集滿 5 顆糖果！解鎖【華麗愛紗公主服裝】走過會結霜＋空白鍵噴雪！', '#0284c7', 5.5);
    }
  }

  leaveFrostPatch(x, y, z) { // 愛紗公主服裝走過的路留下閃亮冰藍結霜貼片
    const frostGeo = new THREE.CylinderGeometry(0.46, 0.52, 0.025, 14); // 薄圓盤結霜冰面
    const frostMat = new THREE.MeshStandardMaterial({ // 冰藍結霜材質
      color: 0xe0f2fe, // 冰晶白藍
      emissive: 0x38bdf8, // 冰藍微光
      emissiveIntensity: 0.45, // 發光強度
      roughness: 0.15, // 光滑冰面感
      transparent: true, // 啟用透明以便隨時間漸淡
      opacity: 0.85 // 初始不透明度
    });

    const frostMesh = new THREE.Mesh(frostGeo, frostMat); // 結霜網格
    frostMesh.position.set(x, y + 0.015, z); // 貼在平台或橋面正上方
    frostMesh.receiveShadow = true; // 接收陰影
    this.scene.add(frostMesh); // 加入場景

    this.frostPatches.push({ // 存入結霜陣列（保留約 7 秒後漸漸融化消失）
      mesh: frostMesh,
      mat: frostMat,
      life: 7.0,
      maxLife: 7.0
    });
  }

  triggerPlayerSpaceAction() { // 按下空白鍵時的行為：愛紗公主噴雪攻擊／未解鎖服裝則揮動房屋旁的雪杖
    if (!this.playerParts) return; // 確認玩家存在

    const playerPos = this.playerParts.root.position.clone(); // 玩家位置
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.playerParts.root.quaternion).normalize(); // 玩家面向前方單位向量

    if (this.hasUnlockedElsaOutfit) { // 情況 A：已得到隱藏服裝（華麗愛紗公主服裝）-> 按空白鍵噴雪攻擊
      this.wandSwingTimer = 0.28; // 抬手施放噴雪姿勢
      this.spawnSnowSprayParticles(playerPos, forward); // 向前噴出大量冰晶雪霧粒子

      for (let i = this.yetis.length - 1; i >= 0; i--) { // 檢查前方扇形範圍內的雪怪是否被噴雪命中
        const yeti = this.yetis[i]; // 取得雪怪
        const toYeti = new THREE.Vector3(yeti.root.position.x - playerPos.x, 0, yeti.root.position.z - playerPos.z); // 指向雪怪向量
        const dist = toYeti.length(); // 與雪怪距離
        if (dist <= 4.4) { // 噴雪攻擊射程 4.4 單位內
          const dot = dist > 0.001 ? forward.dot(toYeti.clone().normalize()) : 1; // 判斷是否在前方扇形區
          if (dot >= 0.25 || dist <= 1.5) { // 前方約 150 度扇形或貼身距離皆可命中
            this.damageYeti(i, 1, forward); // 扣 1 滴血（打 5 次死掉）
          }
        }
      }
    } else if (this.playerHasSnowWand) { // 情況 B：沒有隱藏服裝，但已去房屋旁邊拿雪杖 -> 按空白鍵揮雪杖攻擊
      this.wandSwingTimer = 0.32; // 觸發右手揮動雪杖動畫
      this.spawnWandSparkParticles(playerPos, forward); // 揮杖發出冰藍星芒粒子

      for (let i = this.yetis.length - 1; i >= 0; i--) { // 檢查前方近戰範圍內的雪怪
        const yeti = this.yetis[i]; // 取得雪怪
        const toYeti = new THREE.Vector3(yeti.root.position.x - playerPos.x, 0, yeti.root.position.z - playerPos.z); // 指向雪怪向量
        const dist = toYeti.length(); // 與雪怪距離
        if (dist <= 2.9) { // 雪杖近戰揮擊距離 2.9 單位
          const dot = dist > 0.001 ? forward.dot(toYeti.clone().normalize()) : 1; // 前方方向判定
          if (dot >= 0.15 || dist <= 1.4) { // 前方揮擊命中
            this.damageYeti(i, 1, forward); // 扣 1 滴血（一樣打 5 次死掉）
          }
        }
      }
    } else { // 情況 C：尚未解鎖愛紗服裝，也還沒去房屋旁邊拿雪杖
      if (typeof this.onNotifyEvent === 'function') {
        this.onNotifyEvent('🪄 尚未取得武器！請集滿 5 顆糖果或先去【房屋旁邊拿雪杖】！', '#d97706', 3.0);
      }
    }
  }

  spawnSnowSprayParticles(originPos, forwardDir) { // 愛紗公主按空白鍵向前方噴出冰霜雪霧粒子
    const count = 42; // 單次噴雪粒子數
    const positions = new Float32Array(count * 3); // 頂點位置陣列
    const velocities = []; // 每顆雪粒速度向量

    for (let i = 0; i < count; i++) { // 初始化噴雪粒子位置與扇形速度
      positions[i * 3] = originPos.x + forwardDir.x * 0.45; // 起始 X
      positions[i * 3 + 1] = originPos.y + 0.95 + (Math.random() - 0.5) * 0.25; // 起始高度
      positions[i * 3 + 2] = originPos.z + forwardDir.z * 0.45; // 起始 Z

      const spreadAngle = (Math.random() - 0.5) * 0.75; // 扇形擴散角
      const speed = 5.5 + Math.random() * 4.5; // 噴射速度
      const dir = forwardDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spreadAngle); // 旋轉噴射方向
      velocities.push(new THREE.Vector3(dir.x * speed, (Math.random() - 0.2) * 1.4, dir.z * speed)); // 存入速度
    }

    const geo = new THREE.BufferGeometry(); // 建立幾何體
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3)); // 綁定頂點
    const mat = new THREE.PointsMaterial({ // 冰藍雪霧粒子材質
      color: 0xe0f2fe,
      size: 0.28,
      transparent: true,
      opacity: 0.95
    });

    const points = new THREE.Points(geo, mat); // 建立粒子點雲
    this.scene.add(points); // 加入場景
    this.snowSprays.push({ points, mat, velocities, life: 0.55, maxLife: 0.55 }); // 加入噴雪特效管理陣列
  }

  spawnWandSparkParticles(originPos, forwardDir) { // 揮動雪杖時發出冰晶星芒粒子
    const count = 24; // 粒子數量
    const positions = new Float32Array(count * 3); // 頂點陣列
    const velocities = []; // 速度陣列

    for (let i = 0; i < count; i++) { // 初始化星芒粒子
      positions[i * 3] = originPos.x + forwardDir.x * 0.7;
      positions[i * 3 + 1] = originPos.y + 0.85;
      positions[i * 3 + 2] = originPos.z + forwardDir.z * 0.7;

      const spreadAngle = (Math.random() - 0.5) * 1.1; // 揮擊扇形
      const speed = 3.2 + Math.random() * 2.5; // 飛散速度
      const dir = forwardDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spreadAngle);
      velocities.push(new THREE.Vector3(dir.x * speed, Math.random() * 1.5, dir.z * speed));
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0x38bdf8,
      size: 0.24,
      transparent: true,
      opacity: 0.9
    });

    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    this.snowSprays.push({ points, mat, velocities, life: 0.4, maxLife: 0.4 });
  }

  damageYeti(yetiIndex, dmg, knockbackDir) { // 對指定雪怪造成傷害，打滿 5 次即死掉消失
    const yeti = this.yetis[yetiIndex]; // 取得雪怪物件
    if (!yeti) return; // 安全檢查

    yeti.hp -= dmg; // 扣除血量（每次扣 1，5 次歸零）
    yeti.hitFlashTimer = 0.25; // 觸發受擊回饋

    const kbPos = yeti.root.position.clone().addScaledVector(knockbackDir, 0.55); // 受擊微幅擊退
    const validY = this.isPointOnWalkableSurface(kbPos.x, kbPos.z); // 確保擊退不掉入水面
    if (validY !== null) {
      yeti.root.position.set(kbPos.x, validY, kbPos.z); // 套用擊退位置
    }

    if (yeti.hp <= 0) { // 血量歸零（打 5 次死掉）
      this.scene.remove(yeti.root); // 從場景移除雪怪
      this.yetis.splice(yetiIndex, 1); // 從陣列移除
      if (typeof this.onNotifyEvent === 'function') { // 顯示擊倒提示橫幅
        this.onNotifyEvent('🎉 成功擊倒追擊的雪怪！繼續探索聖誕平台吧！', '#16a34a', 3.8);
      }
    }
  }

  isPointOnWalkableSurface(x, z) { // 檢查座標 (x, z) 是否在平台或橋樑上（不能走水面）
    for (const p of this.platforms) { // 檢查 3 塊方形平台範圍
      const half = p.size * 0.48; // 平台安全邊界半寬
      if (Math.abs(x - p.x) <= half && Math.abs(z - p.z) <= half) { // 若在平台內
        return p.topY; // 回傳平台頂面高度
      }
    }

    const pairs = [ // 檢查 3 座連接橋範圍
      [0, 1],
      [1, 2],
      [2, 0]
    ];
    for (const [i, j] of pairs) { // 逐一檢查橋樑線段距離
      const a = this.platforms[i];
      const b = this.platforms[j];
      const ax = a.x;
      const az = a.z;
      const bx = b.x;
      const bz = b.z;

      const abx = bx - ax;
      const abz = bz - az;
      const lenSq = Math.max(0.0001, abx * abx + abz * abz);
      const t = Math.max(0.12, Math.min(0.88, ((x - ax) * abx + (z - az) * abz) / lenSq));
      const projX = ax + abx * t;
      const projZ = az + abz * t;
      const distToBridge = Math.hypot(x - projX, z - projZ);

      if (distToBridge <= 0.78) { // 橋面安全寬度
        return 0.84; // 回傳橋面通行高度
      }
    }

    return null; // 不在任何平台或橋樑上（即水面），回傳 null 禁止行走
  }

  resolveObstacleCollision(pos, agentRadius = 0.45) { // 防止玩家穿越房屋、裝飾物品與路人
    for (const obs of this.obstacles) { // 檢查靜態障礙物（房屋、樹、長椅、路燈、聖誕樹）
      const dx = pos.x - obs.x;
      const dz = pos.z - obs.z;
      const dist = Math.hypot(dx, dz);
      const minDist = obs.radius + agentRadius;
      if (dist < minDist) {
        const nx = dist > 0.0001 ? dx / dist : 1;
        const nz = dist > 0.0001 ? dz / dist : 0;
        pos.x = obs.x + nx * minDist;
        pos.z = obs.z + nz * minDist;
      }
    }

    for (const npc of this.characters) { // 檢查動態路人碰撞
      const dx = pos.x - npc.root.position.x;
      const dz = pos.z - npc.root.position.z;
      const dist = Math.hypot(dx, dz);
      const minDist = 0.85;
      if (dist < minDist) {
        const nx = dist > 0.0001 ? dx / dist : 1;
        const nz = dist > 0.0001 ? dz / dist : 0;
        pos.x = npc.root.position.x + nx * minDist;
        pos.z = npc.root.position.z + nz * minDist;
      }
    }
  }

  movePlayerToScreenPoint(screenX, screenY) { // 透過滑鼠點擊螢幕位置設定玩家移動目標
    if (!this.playerParts) return;

    const ndc = new THREE.Vector2(
      (screenX / this.width) * 2 - 1,
      -(screenY / this.height) * 2 + 1
    );

    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.walkableMeshes, false);

    if (hits.length > 0) {
      const pt = hits[0].point.clone();
      const candidate = new THREE.Vector3(pt.x, pt.y, pt.z);
      this.resolveObstacleCollision(candidate, 0.5);
      const validY = this.isPointOnWalkableSurface(candidate.x, candidate.z);
      if (validY !== null) {
        this.playerTarget.set(candidate.x, validY, candidate.z);
      }
    }
  }

  getPlayerScreenPosition() { // 取得玩家頭頂上方在 2D 畫布上的投影座標
    if (!this.playerParts) return null;
    const worldTop = this.playerParts.root.position.clone().add(new THREE.Vector3(0, 1.82, 0));
    const projected = worldTop.clone().project(this.camera);
    const visible = projected.z < 1;
    return {
      x: (projected.x * 0.5 + 0.5) * this.width,
      y: (-projected.y * 0.5 + 0.5) * this.height,
      visible
    };
  }

  getYetiHealthScreenData() { // 取得所有存活雪怪頭頂血量條在螢幕上的投影位置與血量
    const results = []; // 回傳陣列
    for (const yeti of this.yetis) { // 逐隻計算雪怪頭頂投影
      const topWorld = yeti.root.position.clone().add(new THREE.Vector3(0, 2.25, 0)); // 雪怪頭頂上方
      const proj = topWorld.project(this.camera); // 投影到螢幕空間
      results.push({
        x: (proj.x * 0.5 + 0.5) * this.width,
        y: (-proj.y * 0.5 + 0.5) * this.height,
        visible: proj.z < 1,
        hp: yeti.hp,
        maxHp: yeti.maxHp
      });
    }
    return results; // 回傳血量條資料
  }

  update(dt, isRunning = false, isGameStarted = false) { // 每幀更新雪花、糖果、雪杖、結霜、噴雪粒子、雪怪與玩家移動
    this.time += dt; // 累加時間

    if (this.waterMesh) { // 水面微幅起伏
      this.waterMesh.position.y = -0.6 + Math.sin(this.time * 1.4) * 0.035;
    }

    for (let i = 0; i < this.candies.length; i++) { // 更新未蒐集聖誕糖果的漂浮與旋轉動畫
      const candy = this.candies[i];
      if (!candy.collected) {
        candy.group.position.y = candy.baseY + Math.sin(this.time * 3.2 + i) * 0.12;
        candy.bodyTilt.rotation.y = this.time * 2.2 + i;
      }
    }

    for (let i = 0; i < this.snowWands.length; i++) { // 更新房屋旁未拾取雪杖的旋轉光澤動畫
      const wand = this.snowWands[i];
      if (!wand.picked) {
        wand.wandMesh.rotation.y = this.time * 2.0 + i;
      }
    }

    for (let i = this.frostPatches.length - 1; i >= 0; i--) { // 更新愛紗走過留下的結霜地面漸淡消失
      const fp = this.frostPatches[i];
      fp.life -= dt;
      if (fp.life <= 0) {
        this.scene.remove(fp.mesh);
        this.frostPatches.splice(i, 1);
      } else {
        fp.mat.opacity = 0.85 * (fp.life / fp.maxLife);
      }
    }

    for (let i = this.snowSprays.length - 1; i >= 0; i--) { // 更新空白鍵噴雪與雪杖星芒粒子飛行
      const sp = this.snowSprays[i];
      sp.life -= dt;
      if (sp.life <= 0) {
        this.scene.remove(sp.points);
        this.snowSprays.splice(i, 1);
      } else {
        const posAttr = sp.points.geometry.getAttribute('position');
        for (let k = 0; k < posAttr.count; k++) {
          const vel = sp.velocities[k];
          posAttr.setX(k, posAttr.getX(k) + vel.x * dt);
          posAttr.setY(k, posAttr.getY(k) + vel.y * dt);
          posAttr.setZ(k, posAttr.getZ(k) + vel.z * dt);
        }
        posAttr.needsUpdate = true;
        sp.mat.opacity = sp.life / sp.maxLife;
      }
    }

    if (this.snowPoints) { // 更新下雪粒子位置
      const posAttr = this.snowPoints.geometry.getAttribute('position');
      for (let i = 0; i < posAttr.count; i++) {
        let y = posAttr.getY(i) - this.snowVelocities[i] * dt;
        let x = posAttr.getX(i) + Math.sin(this.time * 1.2 + i) * 0.45 * dt;
        if (y < -0.5) {
          y = 24;
          x = (Math.random() - 0.5) * 44;
          posAttr.setZ(i, (Math.random() - 0.5) * 44);
        }
        posAttr.setX(i, x);
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
    }

    for (const c of this.characters) { // 更新 NPC 路人點對點移動與肢體擺動
      const fromPt = c.waypoints[c.currentWpIdx];
      const nextIdx = (c.currentWpIdx + 1) % c.waypoints.length;
      const toPt = c.waypoints[nextIdx];

      const segDist = Math.max(0.001, fromPt.distanceTo(toPt));
      c.progress += (c.speed * dt) / segDist;

      while (c.progress >= 1) {
        c.progress -= 1;
        c.currentWpIdx = nextIdx;
      }

      const activeFrom = c.waypoints[c.currentWpIdx];
      const activeTo = c.waypoints[(c.currentWpIdx + 1) % c.waypoints.length];

      const pos = new THREE.Vector3().lerpVectors(activeFrom, activeTo, Math.min(1, c.progress));
      c.root.position.copy(pos);
      c.root.lookAt(activeTo.x, pos.y, activeTo.z);

      if (c.isCyclist) {
        c.leftArmPivot.rotation.x = -1.05 + Math.sin(this.time * 10 + c.phase) * 0.04;
        c.rightArmPivot.rotation.x = -1.05 - Math.sin(this.time * 10 + c.phase) * 0.04;
        c.leftLegPivot.rotation.x = Math.sin(this.time * 11 + c.phase) * 0.65;
        c.rightLegPivot.rotation.x = Math.sin(this.time * 11 + c.phase + Math.PI) * 0.65;
      } else {
        const legSwing = Math.sin(this.time * 8 + c.phase) * 0.62;
        c.leftLegPivot.rotation.x = legSwing;
        c.rightLegPivot.rotation.x = -legSwing;
        c.leftArmPivot.rotation.x = -legSwing * 0.85;
        c.rightArmPivot.rotation.x = legSwing * 0.85;
      }

      if (c.petGroup) {
        const backOffset = new THREE.Vector3(0, 0, -0.65).applyQuaternion(c.root.quaternion);
        const sideOffset = new THREE.Vector3(0.35, 0, 0).applyQuaternion(c.root.quaternion);
        const desiredPetPos = pos.clone().add(backOffset).add(sideOffset);
        c.petGroup.position.lerp(desiredPetPos, Math.min(1, dt * 6));
        c.petGroup.lookAt(pos.x, desiredPetPos.y, pos.z);
      }
    }

    if (this.playerParts) { // 更新玩家移動、愛紗結霜軌跡、糖果與雪杖拾取
      const curPos = this.playerParts.root.position.clone();
      const toTarget = new THREE.Vector3(this.playerTarget.x - curPos.x, 0, this.playerTarget.z - curPos.z);
      const distToTarget = toTarget.length();

      const moveSpeed = isRunning ? 6.8 : 3.2; // 按 Shift 奔跑速度加快
      let isMoving = false;

      if (distToTarget > 0.08) {
        isMoving = true;
        const stepDist = Math.min(distToTarget, moveSpeed * dt);
        toTarget.normalize();

        const nextPos = new THREE.Vector3(
          curPos.x + toTarget.x * stepDist,
          curPos.y,
          curPos.z + toTarget.z * stepDist
        );

        this.resolveObstacleCollision(nextPos, 0.45);
        const validSurfaceY = this.isPointOnWalkableSurface(nextPos.x, nextPos.z);

        if (validSurfaceY !== null) {
          nextPos.y = validSurfaceY;
          this.playerParts.root.position.copy(nextPos);
          this.playerParts.root.lookAt(nextPos.x + toTarget.x, nextPos.y, nextPos.z + toTarget.z);

          if (this.hasUnlockedElsaOutfit) { // 若已解鎖愛紗公主服裝，走過的路會自動結霜
            if (nextPos.distanceTo(this.lastFrostPos) >= 0.42) { // 每前進 0.42 單位留下一片結霜
              this.leaveFrostPatch(nextPos.x, nextPos.y, nextPos.z); // 生成結霜地面
              this.lastFrostPos.copy(nextPos); // 更新最後結霜座標
            }
          }
        } else {
          this.playerTarget.copy(curPos);
          isMoving = false;
        }
      }

      if (isGameStarted) { // 檢查是否拾取房屋旁的雪杖或聖誕糖果
        const pCurrent = this.playerParts.root.position;

        if (!this.playerHasSnowWand && !this.hasUnlockedElsaOutfit) { // 檢查是否靠近房屋旁的雪杖
          for (const wand of this.snowWands) {
            if (!wand.picked && Math.hypot(pCurrent.x - wand.x, pCurrent.z - wand.z) <= 1.05) {
              wand.picked = true; // 標記已拾取
              this.scene.remove(wand.group); // 移除地上雪杖
              this.playerHasSnowWand = true; // 玩家獲得雪杖
              const keepTarget = this.playerTarget.clone(); // 保留目前目標點
              this.configurePlayer({ ...this.playerOptions, nickname: this.playerNickname }); // 重建角色使右手握住雪杖
              this.playerTarget.copy(keepTarget); // 還原移動目標
              if (typeof this.onNotifyEvent === 'function') {
                this.onNotifyEvent('🪄 拿到房屋旁的【冰晶雪杖】了！按【空白鍵】可揮杖攻擊雪怪（打 5 次擊倒）！', '#0369a1', 4.5);
              }
              break;
            }
          }
        }

        for (const candy of this.candies) { // 檢查是否靠近並吃到聖誕糖果（或毒糖果）
          if (!candy.collected) {
            const distToCandy = Math.hypot(pCurrent.x - candy.x, pCurrent.z - candy.z);
            if (distToCandy <= 0.95) {
              candy.collected = true; // 標記已拾取
              this.scene.remove(candy.group); // 移除糖果模型

              if (candy.isPoison) { // 若吃到機率性毒糖果 -> 出現雪怪追著跑！
                this.spawnYetiChaser(candy.x, candy.z); // 召喚追擊雪怪
              } else { // 若吃到正常聖誕糖果 -> 累加糖果數量
                this.collectedCandies += 1;
                if (this.collectedCandies >= this.totalCandies) { // 集滿 5 顆解鎖華麗愛紗公主服裝
                  this.unlockElsaPrincessOutfit();
                } else if (typeof this.onNotifyEvent === 'function') {
                  this.onNotifyEvent(`🍬 蒐集到聖誕糖果！（進度 ${this.collectedCandies} / ${this.totalCandies}）`, '#16a34a', 2.4);
                }
              }
            }
          }
        }
      }

      const swingSpeed = isRunning ? 15 : 8.5;
      const swingAmp = isRunning ? 0.85 : 0.6;
      if (isMoving) {
        this.playerWalkPhase += dt * swingSpeed;
        const legAng = Math.sin(this.playerWalkPhase) * swingAmp;
        this.playerParts.leftLegPivot.rotation.x = legAng;
        this.playerParts.rightLegPivot.rotation.x = -legAng;
        this.playerParts.leftArmPivot.rotation.x = -legAng * 0.85;
        this.playerParts.rightArmPivot.rotation.x = legAng * 0.85;
      } else {
        this.playerParts.leftLegPivot.rotation.x *= 0.8;
        this.playerParts.rightLegPivot.rotation.x *= 0.8;
        this.playerParts.leftArmPivot.rotation.x *= 0.8;
        this.playerParts.rightArmPivot.rotation.x *= 0.8;
      }

      if (this.wandSwingTimer > 0) { // 空白鍵噴雪或揮動雪杖時舉起右手攻擊動作
        this.wandSwingTimer -= dt;
        this.playerParts.rightArmPivot.rotation.x = -1.65; // 右手向前高舉施法／揮杖
      }

      if (this.playerParts.petGroup) { // 更新玩家隨行寵物位置
        const pNow = this.playerParts.root.position;
        const backOff = new THREE.Vector3(0, 0, -0.65).applyQuaternion(this.playerParts.root.quaternion);
        const sideOff = new THREE.Vector3(-0.35, 0, 0).applyQuaternion(this.playerParts.root.quaternion);
        const targetPet = pNow.clone().add(backOff).add(sideOff);
        const petSurfaceY = this.isPointOnWalkableSurface(targetPet.x, targetPet.z);
        if (petSurfaceY !== null) {
          targetPet.y = petSurfaceY;
          this.playerParts.petGroup.position.lerp(targetPet, Math.min(1, dt * 6));
          this.playerParts.petGroup.lookAt(pNow.x, targetPet.y, pNow.z);
        }
      }
    }

    if (this.playerParts && this.yetis.length > 0) { // 更新雪怪追著玩家跑的 AI 與肢體動作
      const targetPlayerPos = this.playerParts.root.position; // 玩家目前座標
      for (const yeti of this.yetis) { // 逐隻更新雪怪追擊
        const yPos = yeti.root.position.clone(); // 雪怪目前座標
        const toPlayer = new THREE.Vector3(targetPlayerPos.x - yPos.x, 0, targetPlayerPos.z - yPos.z); // 指向玩家方向
        const dist = toPlayer.length(); // 與玩家距離

        if (dist > 0.95) { // 保持安全貼身距離並持續追著玩家跑
          toPlayer.normalize(); // 單位化方向
          const chaseSpeed = 2.65; // 雪怪追擊速度（比走路略快、比按 Shift 奔跑慢，讓玩家可拉開距離反擊）
          const candPos = yPos.clone().addScaledVector(toPlayer, chaseSpeed * dt); // 下一步候選座標
          const surfaceY = this.isPointOnWalkableSurface(candPos.x, candPos.z); // 確認雪怪也不會掉進水裡

          if (surfaceY !== null) { // 若在平台或橋樑上則正常前進
            candPos.y = surfaceY;
            yeti.root.position.copy(candPos);
          } else { // 若遇到水面邊界則朝目標方向滑動尋找橋樑路徑
            const slideX = new THREE.Vector3(yPos.x + toPlayer.x * chaseSpeed * dt, yPos.y, yPos.z);
            const slideZ = new THREE.Vector3(yPos.x, yPos.y, yPos.z + toPlayer.z * chaseSpeed * dt);
            const yX = this.isPointOnWalkableSurface(slideX.x, slideX.z);
            const yZ = this.isPointOnWalkableSurface(slideZ.x, slideZ.z);
            if (yX !== null) yeti.root.position.set(slideX.x, yX, slideX.z);
            else if (yZ !== null) yeti.root.position.set(slideZ.x, yZ, slideZ.z);
          }
        }

        yeti.root.lookAt(targetPlayerPos.x, yeti.root.position.y, targetPlayerPos.z); // 雪怪始終面向玩家
        const swing = Math.sin(this.time * 10 + yeti.phase) * 0.65; // 追擊跑步擺動
        yeti.leftLegPivot.rotation.x = swing; // 左腿擺動
        yeti.rightLegPivot.rotation.x = -swing; // 右腿反向擺動
        yeti.leftArmPivot.rotation.x = -0.7 + swing * 0.45; // 雙臂張開向前追撲
        yeti.rightArmPivot.rotation.x = -0.7 - swing * 0.45;
      }
    }

    this.syncCameraPosition(); // 同步更新攝影機空間位置
  }

  syncCameraPosition() { // 依 viewSize、方位角與俯仰角更新透視攝影機座標（不隨游標移動）
    const focusPoint = new THREE.Vector3(0, 0.5, 1.0);
    const dist = this.viewSize;

    const cosElev = Math.cos(this.elevation);
    const sinElev = Math.sin(this.elevation);
    const cosAzim = Math.cos(this.azimuth);
    const sinAzim = Math.sin(this.azimuth);

    const camX = focusPoint.x + dist * cosElev * sinAzim;
    const camY = focusPoint.y + dist * sinElev;
    const camZ = focusPoint.z + dist * cosElev * cosAzim;

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(focusPoint);
  }

  setViewSize(newSize) { // 透過滑鼠滾輪調整 viewSize 縮放距離
    this.viewSize = newSize;
    this.syncCameraPosition();
  }

  rotateCamera(deltaAzimuth, deltaElevation) { // 透過滑鼠左鍵拖曳旋轉攝影機角度
    this.azimuth += deltaAzimuth;
    this.elevation = Math.max(0.15, Math.min(Math.PI * 0.46, this.elevation + deltaElevation));
    this.syncCameraPosition();
  }

  resize(newWidth, newHeight) { // 視窗大小改變時同步調整渲染器與攝影機長寬比
    this.width = newWidth;
    this.height = newHeight;
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height);
  }

  render() { // 渲染 Three.js 場景
    this.renderer.render(this.scene, this.camera);
  }
}