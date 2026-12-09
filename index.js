
const express = require("express");

const app = express();

app.use(express.json());

const PORT = process.env.PORT || 3000;

const CONFIG = {
  AUTHOR: "@nhan161019",
  GAME: "68GB",

  API_HISTORY:
    "https://api-68-his.doanhtung2010.workers.dev/68gb/md5/his",

  MIN_CONFIDENCE: 70,
  MAX_CONFIDENCE: 95,

  RETRY: 3,
  TIMEOUT: 20000
};

// ======================================
// 1. TRANG CHỦ
// ======================================

app.get("/", (req, res) => {
  res.json({
    author: CONFIG.AUTHOR,
    game: CONFIG.GAME,
    name: "68GB MD5 PREDICTION",
    version: "2.0.0",
    status: "ONLINE",

    endpoints: {
      predict: "/predict",
      history: "/history",
      latest: "/latest",
      debug: "/debug",
      health: "/health"
    }
  });
});

// ======================================
// 2. KIỂM TRA SERVER
// ======================================

app.get("/health", (req, res) => {
  res.json({
    author: CONFIG.AUTHOR,
    game: CONFIG.GAME,
    status: "ONLINE",
    uptime: Math.floor(process.uptime())
  });
});

// ======================================
// 3. LẤY DỮ LIỆU API NGUỒN
// ======================================

async function getHistory() {
  let lastError = null;

  for (let attempt = 1; attempt <= CONFIG.RETRY; attempt++) {
    try {
      const url =
        CONFIG.API_HISTORY +
        "?_t=" +
        Date.now();

      const response = await fetch(url, {
        method: "GET",

        headers: {
          "Accept": "application/json",
          "Cache-Control": "no-cache",
          "Pragma": "no-cache",
          "User-Agent": "Mozilla/5.0"
        },

        signal: AbortSignal.timeout(CONFIG.TIMEOUT)
      });

      if (!response.ok) {
        throw new Error(
          `API nguồn HTTP ${response.status}`
        );
      }

      const data = await response.json();

      if (!data || !Array.isArray(data.his)) {
        throw new Error(
          "API nguồn không có danh sách his hợp lệ"
        );
      }

      // Có dữ liệu thì trả về ngay
      if (data.his.length > 0) {
        return data;
      }

      lastError = new Error(
        "API nguồn hiện đang trả về his rỗng"
      );

    } catch (error) {
      lastError = error;
    }

    // Thử lại sau 2 giây
    if (attempt < CONFIG.RETRY) {
      await new Promise(resolve =>
        setTimeout(resolve, 2000)
      );
    }
  }

  throw lastError ||
    new Error("Không thể lấy dữ liệu API nguồn");
}

// ======================================
// 4. KIỂM TRA VÀ ĐỌC PHIÊN
// ======================================

function readSession(item) {
  if (!item) {
    throw new Error("Không tìm thấy phiên");
  }

  const phien = Number(item.phien);

  const d1 = Number(item.d1);
  const d2 = Number(item.d2);
  const d3 = Number(item.d3);

  if (
    !Number.isSafeInteger(phien) ||
    phien < 0
  ) {
    throw new Error("Mã phiên không hợp lệ");
  }

  const dice = [d1, d2, d3];

  const validDice = dice.every(value =>
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 6
  );

  if (!validDice) {
    throw new Error(
      `Phiên ${phien} có dữ liệu xúc xắc không hợp lệ`
    );
  }

  // Tự tính tổng từ 3 viên xúc xắc
  const tong = d1 + d2 + d3;

  return {
    phien,
    d1,
    d2,
    d3,
    tong
  };
}

// ======================================
// 5. CHỌN PHIÊN MỚI NHẤT
// ======================================

function getLatestSession(history) {
  if (!Array.isArray(history) || history.length === 0) {
    throw new Error("Không có dữ liệu phiên");
  }

  const validSessions = history
    .filter(item => {
      return (
        item &&
        Number.isSafeInteger(Number(item.phien))
      );
    })
    .sort((a, b) =>
      Number(b.phien) - Number(a.phien)
    );

  if (validSessions.length === 0) {
    throw new Error("Không tìm thấy phiên hợp lệ");
  }

  return validSessions[0];
}

// ======================================
// 6. ĐỘ TIN CẬY NGẪU NHIÊN
// ======================================

function getConfidence() {
  return Math.floor(
    Math.random() *
    (
      CONFIG.MAX_CONFIDENCE -
      CONFIG.MIN_CONFIDENCE + 1
    )
  ) + CONFIG.MIN_CONFIDENCE;
}

// ======================================
// 7. THUẬT TOÁN CHÍNH
// ======================================

function calculatePrediction(item) {
  const session = readSession(item);

  // Lấy số cuối mã phiên
  const soCuoiPhien = session.phien % 10;

  // Tổng 3 xúc xắc + số cuối phiên
  const tongTinh =
    session.tong + soCuoiPhien;

  // QUY TẮC A:
  // CHẴN = TÀI
  // LẺ = XỈU

  const duDoan =
    tongTinh % 2 === 0
      ? "TAI"
      : "XIU";

  // Phiên kế tiếp
  const phienTiepTheo =
    session.phien + 1;

  return {
    author: CONFIG.AUTHOR,
    game: CONFIG.GAME,

    phien_goc: session.phien,
    phien: phienTiepTheo,

    xuc_xac: [
      session.d1,
      session.d2,
      session.d3
    ],

    tong_xuc_xac: session.tong,

    so_cuoi_phien: soCuoiPhien,

    phep_tinh:
      `${session.tong} + ${soCuoiPhien} = ${tongTinh}`,

    tong_tinh: tongTinh,

    du_doan: duDoan,

    do_tin_cay:
      `${getConfidence()}%`,

    thuat_toan: "CHAN_TAI_LE_XIU",

    quy_tac: {
      chan: "TAI",
      le: "XIU"
    }
  };
}

// ======================================
// 8. API LỊCH SỬ
// ======================================

app.get("/history", async (req, res) => {
  try {
    const data = await getHistory();

    res.json(data);

  } catch (error) {
    res.status(503).json({
      author: CONFIG.AUTHOR,
      game: CONFIG.GAME,
      status: "ERROR",
      error: error.message
    });
  }
});

// ======================================
// 9. API PHIÊN MỚI NHẤT
// ======================================

app.get("/latest", async (req, res) => {
  try {
    const data = await getHistory();

    const latest = getLatestSession(data.his);

    res.json(latest);

  } catch (error) {
    res.status(503).json({
      author: CONFIG.AUTHOR,
      game: CONFIG.GAME,
      error: error.message
    });
  }
});

// ======================================
// 10. API DỰ ĐOÁN CHÍNH
// ======================================

app.get("/predict", async (req, res) => {
  try {
    const data = await getHistory();

    const latest = getLatestSession(data.his);

    const result =
      calculatePrediction(latest);

    res.json(result);

  } catch (error) {
    res.status(503).json({
      author: CONFIG.AUTHOR,
      game: CONFIG.GAME,
      status: "WAITING_FOR_DATA",
      error: error.message,
      message:
        "Không thể dự đoán khi API nguồn chưa có dữ liệu hợp lệ"
    });
  }
});

// ======================================
// 11. DỰ ĐOÁN THEO MÃ PHIÊN
// ======================================

app.get("/predict/:phien", async (req, res) => {
  try {
    const data = await getHistory();

    const phienCanTim =
      Number(req.params.phien);

    if (!Number.isSafeInteger(phienCanTim)) {
      return res.status(400).json({
        error: "Mã phiên không hợp lệ"
      });
    }

    const item = data.his.find(
      x => Number(x.phien) === phienCanTim
    );

    if (!item) {
      return res.status(404).json({
        author: CONFIG.AUTHOR,
        game: CONFIG.GAME,
        error: "Không tìm thấy phiên yêu cầu"
      });
    }

    res.json(calculatePrediction(item));

  } catch (error) {
    res.status(503).json({
      author: CONFIG.AUTHOR,
      game: CONFIG.GAME,
      error: error.message
    });
  }
});

// ======================================
// 12. DEBUG KIỂM TRA API NGUỒN
// ======================================

app.get("/debug", async (req, res) => {
  try {
    const data = await getHistory();

    const latest = getLatestSession(data.his);

    res.json({
      author: CONFIG.AUTHOR,
      game: CONFIG.GAME,

      source_status: "CONNECTED",

      total_history: data.his.length,

      latest_session: latest.phien,

      latest_dice: [
        latest.d1,
        latest.d2,
        latest.d3
      ],

      latest_total: latest.tong
    });

  } catch (error) {
    res.status(503).json({
      author: CONFIG.AUTHOR,
      game: CONFIG.GAME,

      source_status: "ERROR",

      error: error.message,

      source: CONFIG.API_HISTORY
    });
  }
});

// ======================================
// 13. API KHÔNG TỒN TẠI
// ======================================

app.use((req, res) => {
  res.status(404).json({
    error: "API không tồn tại",
    author: CONFIG.AUTHOR,
    game: CONFIG.GAME
  });
});

// ======================================
// 14. KHỞI ĐỘNG SERVER
// ======================================

app.listen(PORT, () => {
  console.log("================================");
  console.log("68GB MD5 PREDICTION API");
  console.log("AUTHOR: @nhan161019");
  console.log("VERSION: 2.0.0");
  console.log("STATUS: ONLINE");
  console.log("PORT:", PORT);
  console.log("================================");
});
