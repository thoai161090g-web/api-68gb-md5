
const express = require("express");

const app = express();

app.use(express.json());

const PORT = process.env.PORT || 3000;

const API_HISTORY =
  "https://api-68-his.doanhtung2010.workers.dev/68gb/md5/his";

// Cấu hình
const CONFIG = {
  author: "@nhan161019",
  game: "68GB",
  minConfidence: 70,
  maxConfidence: 95
};

// Lấy dữ liệu API lịch sử
async function getHistory() {
  const response = await fetch(API_HISTORY, {
    method: "GET",
    headers: {
      "Accept": "application/json",
      "User-Agent": "Mozilla/5.0"
    },
    signal: AbortSignal.timeout(15000)
  });

  if (!response.ok) {
    throw new Error(
      `API lịch sử trả về lỗi HTTP ${response.status}`
    );
  }

  const data = await response.json();

  if (!data || !Array.isArray(data.his)) {
    throw new Error("Không tìm thấy danh sách his");
  }

  return data;
}

// Kiểm tra dữ liệu phiên
function validateSession(item) {
  if (!item) {
    throw new Error("Không tìm thấy dữ liệu phiên");
  }

  const phien = Number(item.phien);
  const d1 = Number(item.d1);
  const d2 = Number(item.d2);
  const d3 = Number(item.d3);

  if (!Number.isSafeInteger(phien) || phien < 0) {
    throw new Error("Mã phiên không hợp lệ");
  }

  const dice = [d1, d2, d3];

  if (!dice.every(
    n => Number.isInteger(n) && n >= 1 && n <= 6
  )) {
    throw new Error("Dữ liệu xúc xắc không hợp lệ");
  }

  const tong = dice.reduce((a, b) => a + b, 0);

  return {
    phien,
    d1,
    d2,
    d3,
    tong
  };
}

// Tạo độ tin cậy ngẫu nhiên
function randomConfidence() {
  return Math.floor(
    Math.random() *
    (CONFIG.maxConfidence - CONFIG.minConfidence + 1)
  ) + CONFIG.minConfidence;
}

// THUẬT TOÁN DỰ ĐOÁN
function calculatePrediction(item) {
  const session = validateSession(item);

  // Lấy số cuối của phiên
  const soCuoi = session.phien % 10;

  // Tổng xúc xắc + số cuối phiên
  const tongTinh = session.tong + soCuoi;

  // QUY TẮC A:
  // CHẴN = TÀI
  // LẺ = XỈU
  const duDoan =
    tongTinh % 2 === 0 ? "TAI" : "XIU";

  // Phiên tiếp theo
  const phienTiepTheo = session.phien + 1;

  return {
    author: CONFIG.author,
    game: CONFIG.game,

    phien_goc: session.phien,
    phien: phienTiepTheo,

    xuc_xac: [
      session.d1,
      session.d2,
      session.d3
    ],

    tong_xuc_xac: session.tong,
    so_cuoi_phien: soCuoi,

    phep_tinh:
      `${session.tong} + ${soCuoi} = ${tongTinh}`,

    tong_tinh: tongTinh,

    du_doan: duDoan,

    do_tin_cay: `${randomConfidence()}%`,

    thuat_toan: "CHAN_TAI_LE_XIU"
  };
}

// API trang chủ
app.get("/", (req, res) => {
  res.json({
    author: CONFIG.author,
    game: CONFIG.game,
    status: "ONLINE",
    message: "68GB Prediction API",
    endpoints: [
      "/predict",
      "/history",
      "/latest",
      "/health"
    ]
  });
});

// API kiểm tra server
app.get("/health", (req, res) => {
  res.json({
    status: "ONLINE",
    author: CONFIG.author,
    game: CONFIG.game
  });
});

// API lấy lịch sử
app.get("/history", async (req, res) => {
  try {
    const data = await getHistory();

    res.json(data);

  } catch (error) {
    res.status(502).json({
      error: error.message
    });
  }
});

// API lấy phiên mới nhất
app.get("/latest", async (req, res) => {
  try {
    const data = await getHistory();

    if (data.his.length === 0) {
      return res.status(404).json({
        error: "Chưa có dữ liệu lịch sử"
      });
    }

    res.json(data.his[0]);

  } catch (error) {
    res.status(502).json({
      error: error.message
    });
  }
});

// API DỰ ĐOÁN CHÍNH
app.get("/predict", async (req, res) => {
  try {
    const data = await getHistory();

    if (data.his.length === 0) {
      return res.status(404).json({
        author: CONFIG.author,
        game: CONFIG.game,
        error: "Không có dữ liệu phiên"
      });
    }

    // API đang sắp xếp phiên mới nhất lên đầu
    const latest = data.his[0];

    const result = calculatePrediction(latest);

    res.json(result);

  } catch (error) {
    res.status(500).json({
      author: CONFIG.author,
      game: CONFIG.game,
      error: error.message
    });
  }
});

// API dự đoán theo phiên chỉ định
app.get("/predict/:phien", async (req, res) => {
  try {
    const data = await getHistory();

    const phienCanTim = Number(req.params.phien);

    const item = data.his.find(
      x => Number(x.phien) === phienCanTim
    );

    if (!item) {
      return res.status(404).json({
        error: "Không tìm thấy phiên này"
      });
    }

    res.json(calculatePrediction(item));

  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});

// Khởi động server
app.listen(PORT, () => {
  console.log("--------------------------------");
  console.log("68GB PREDICTION API");
  console.log("Author: @nhan161019");
  console.log("Status: ONLINE");
  console.log(`Port: ${PORT}`);
  console.log("--------------------------------");
});
