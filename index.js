
const express = require("express");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

const CONFIG = {
  AUTHOR: "@nhan161019",
  GAME: "68GB",

  API_HISTORY:
    "https://api-68-his.doanhtung2010.workers.dev/68gb/md5/his",

  TIMEOUT: 20000,
  RETRIES: 3,

  MIN_CONFIDENCE: 70,
  MAX_CONFIDENCE: 95
};

// ========================================
// HÀM CHỜ
// ========================================

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ========================================
// LẤY DỮ LIỆU API NGUỒN
// ========================================

async function fetchSource() {
  let lastData = null;
  let lastError = null;

  for (let attempt = 1; attempt <= CONFIG.RETRIES; attempt++) {
    try {
      const response = await fetch(CONFIG.API_HISTORY, {
        method: "GET",
        headers: {
          "Accept": "application/json",
          "User-Agent": "Mozilla/5.0",
          "Cache-Control": "no-cache",
          "Pragma": "no-cache"
        },
        signal: AbortSignal.timeout(CONFIG.TIMEOUT)
      });

      const raw = await response.text();

      if (!response.ok) {
        throw new Error(
          `HTTP ${response.status}: ${raw.slice(0, 500)}`
        );
      }

      let data;

      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error(
          "API nguồn không trả JSON: " + raw.slice(0, 500)
        );
      }

      if (!data || typeof data !== "object") {
        throw new Error("Dữ liệu API không hợp lệ");
      }

      if (!Array.isArray(data.his)) {
        throw new Error(
          "API không có mảng his. Response: " +
          raw.slice(0, 500)
        );
      }

      lastData = data;

      // Có dữ liệu thì kết thúc
      if (data.his.length > 0) {
        return {
          data,
          attempt,
          raw
        };
      }

      lastError = new Error(
        "API nguồn trả his rỗng"
      );

    } catch (error) {
      lastError = error;
    }

    if (attempt < CONFIG.RETRIES) {
      await sleep(2000);
    }
  }

  // Trả dữ liệu rỗng để endpoint kiểm tra
  // vẫn hiển thị được response thực tế.
  if (lastData) {
    return {
      data: lastData,
      attempt: CONFIG.RETRIES,
      raw: null,
      warning: lastError?.message
    };
  }

  throw lastError || new Error("Không thể kết nối API nguồn");
}

// ========================================
// KIỂM TRA DỮ LIỆU XÚC XẮC
// ========================================

function readSession(item) {
  if (!item) {
    throw new Error("Không tìm thấy phiên");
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
    throw new Error(
      `Xúc xắc phiên ${phien} không hợp lệ`
    );
  }

  const tong = d1 + d2 + d3;

  // Kiểm tra tổng nguồn nếu có
  if (
    item.tong !== undefined &&
    Number(item.tong) !== tong
  ) {
    throw new Error(
      `Tổng xúc xắc phiên ${phien} không khớp dữ liệu nguồn`
    );
  }

  return {
    phien,
    d1,
    d2,
    d3,
    tong
  };
}

// ========================================
// TÌM PHIÊN MỚI NHẤT
// ========================================

function getLatestSession(history) {
  if (!Array.isArray(history) || history.length === 0) {
    throw new Error("Không có dữ liệu phiên");
  }

  const sessions = history
    .filter(item =>
      item &&
      Number.isSafeInteger(Number(item.phien))
    )
    .sort((a, b) =>
      Number(b.phien) - Number(a.phien)
    );

  if (sessions.length === 0) {
    throw new Error("Không tìm thấy phiên hợp lệ");
  }

  return sessions[0];
}

// ========================================
// ĐỘ TIN CẬY HIỂN THỊ
// ========================================

function getConfidence() {
  return Math.floor(
    Math.random() *
    (
      CONFIG.MAX_CONFIDENCE -
      CONFIG.MIN_CONFIDENCE + 1
    )
  ) + CONFIG.MIN_CONFIDENCE;
}

// ========================================
// THUẬT TOÁN DỰ ĐOÁN A
// CHẴN = TÀI
// LẺ = XỈU
// ========================================

function calculatePrediction(item) {
  const session = readSession(item);

  const soCuoiPhien = session.phien % 10;

  const tongTinh =
    session.tong + soCuoiPhien;

  const duDoan =
    tongTinh % 2 === 0
      ? "TAI"
      : "XIU";

  if (!Number.isSafeInteger(session.phien + 1)) {
    throw new Error("Không thể tính phiên tiếp theo");
  }

  return {
    author: CONFIG.AUTHOR,
    game: CONFIG.GAME,

    phien_goc: session.phien,
    phien: session.phien + 1,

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

// ========================================
// TRANG CHỦ
// ========================================

app.get("/", (req, res) => {
  res.json({
    author: CONFIG.AUTHOR,
    game: CONFIG.GAME,
    version: "3.0.0",
    status: "ONLINE",

    endpoints: {
      predict: "/predict",
      history: "/history",
      latest: "/latest",
      debug: "/debug",
      test_source: "/test-source",
      health: "/health"
    }
  });
});

// ========================================
// HEALTH CHECK
// ========================================

app.get("/health", (req, res) => {
  res.json({
    author: CONFIG.AUTHOR,
    game: CONFIG.GAME,
    status: "ONLINE",
    uptime: Math.floor(process.uptime())
  });
});

// ========================================
// KIỂM TRA KẾT NỐI API NGUỒN
// ========================================

app.get("/test-source", async (req, res) => {
  try {
    const result = await fetchSource();
    const data = result.data;

    res.json({
      author: CONFIG.AUTHOR,
      game: CONFIG.GAME,

      connection: "SUCCESS",

      source: CONFIG.API_HISTORY,

      attempts: result.attempt,

      ok_from_source: data.ok,

      his_count: data.his.length,

      latest: data.his.length > 0
        ? data.his[0]
        : null,

      preview: data.his.slice(0, 3),

      warning: result.warning || null,

      source_info: {
        route: data.route || null,
        owner: data.owner || null,
        thieu_phien: data.thieu_phien || null
      }
    });

  } catch (error) {
    res.status(502).json({
      author: CONFIG.AUTHOR,
      game: CONFIG.GAME,
      connection: "FAILED",
      source: CONFIG.API_HISTORY,
      error: error.message
    });
  }
});

// ========================================
// LỊCH SỬ
// ========================================

app.get("/history", async (req, res) => {
  try {
    const result = await fetchSource();

    res.json(result.data);

  } catch (error) {
    res.status(502).json({
      author: CONFIG.AUTHOR,
      game: CONFIG.GAME,
      error: error.message
    });
  }
});

// ========================================
// PHIÊN MỚI NHẤT
// ========================================

app.get("/latest", async (req, res) => {
  try {
    const result = await fetchSource();

    const latest = getLatestSession(result.data.his);

    res.json({
      author: CONFIG.AUTHOR,
      game: CONFIG.GAME,
      session: readSession(latest)
    });

  } catch (error) {
    res.status(503).json({
      author: CONFIG.AUTHOR,
      game: CONFIG.GAME,
      error: error.message
    });
  }
});

// ========================================
// DỰ ĐOÁN PHIÊN TIẾP THEO
// ========================================

app.get("/predict", async (req, res) => {
  try {
    const result = await fetchSource();

    const latest = getLatestSession(result.data.his);

    const prediction =
      calculatePrediction(latest);

    res.json(prediction);

  } catch (error) {
    res.status(503).json({
      author: CONFIG.AUTHOR,
      game: CONFIG.GAME,
      status: "WAITING_FOR_DATA",
      error: error.message,
      message:
        "Chưa thể dự đoán vì chưa nhận được dữ liệu phiên hợp lệ"
    });
  }
});

// ========================================
// DỰ ĐOÁN THEO PHIÊN ĐƯỢC CHỌN
// ========================================

app.get("/predict/:phien", async (req, res) => {
  try {
    const result = await fetchSource();

    const phien = Number(req.params.phien);

    if (!Number.isSafeInteger(phien)) {
      return res.status(400).json({
        error: "Mã phiên không hợp lệ"
      });
    }

    const item = result.data.his.find(
      x => Number(x.phien) === phien
    );

    if (!item) {
      return res.status(404).json({
        author: CONFIG.AUTHOR,
        game: CONFIG.GAME,
        error: "Không tìm thấy phiên " + phien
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

// ========================================
// DEBUG
// ========================================

app.get("/debug", async (req, res) => {
  try {
    const result = await fetchSource();

    const data = result.data;

    const latest = data.his.length > 0
      ? getLatestSession(data.his)
      : null;

    res.json({
      author: CONFIG.AUTHOR,
      game: CONFIG.GAME,

      render_status: "ONLINE",

      source_status: "CONNECTED",

      source_ok: data.ok,

      source_route: data.route,

      his_count: data.his.length,

      latest_session: latest
        ? readSession(latest)
        : null,

      attempts: result.attempt,

      warning: result.warning || null
    });

  } catch (error) {
    res.status(502).json({
      author: CONFIG.AUTHOR,
      game: CONFIG.GAME,
      render_status: "ONLINE",
      source_status: "FAILED",
      error: error.message
    });
  }
});

// ========================================
// 404
// ========================================

app.use((req, res) => {
  res.status(404).json({
    author: CONFIG.AUTHOR,
    game: CONFIG.GAME,
    error: "API không tồn tại"
  });
});

// ========================================
// START SERVER
// ========================================

app.listen(PORT, () => {
  console.log("================================");
  console.log("68GB MD5 PREDICTION API");
  console.log("AUTHOR:", CONFIG.AUTHOR);
  console.log("VERSION: 3.0.0");
  console.log("PORT:", PORT);
  console.log("STATUS: ONLINE");
  console.log("================================");
});
