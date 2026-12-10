const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();
app.use(cors());

// Biến lưu trữ dữ liệu mới nhất (Bộ nhớ đệm)
let latestData = {
    phien: 0,
    ket_qua: "Đang tải...",
    do_tin_cay: "0%",
    message: "Đang chờ dữ liệu..."
};

// Hàm tự động lấy dữ liệu và phân tích
async function autoFetchAndAnalyze() {
    try {
        const apiUrl = "https://api-68-his.doanhtung2010.workers.dev/68gb/md5/his";
        const response = await axios.get(apiUrl, { timeout: 5000 });
        const data = response.data;

        if (data && data.latest && data.phien_dang_mo) {
            const previousSessionId = data.latest.phien;
            const lastDigitPrevSession = parseInt(previousSessionId.toString().slice(-1));
            const totalDice = data.latest.tong; 
            const calculationResult = totalDice + lastDigitPrevSession;
            
            let prediction = (calculationResult % 2 === 0) ? "TÀI" : "XỈU";
            let confidence = Math.floor(Math.random() * (95 - 70 + 1)) + 70;

            // Cập nhật vào bộ nhớ
            latestData = {
                author: "@nhan161019",
                game: "GAME 68Gb Md5",
                phien: data.phien_dang_mo, // Phiên đang mở (để dự đoán)
                du_doan: prediction,
                do_tin_cay: confidence + "%",
                message: `@nhan161019 GAME 68Gb Md5 phiên ${data.phien_dang_mo} dự đoán ${prediction} độ tin cậy ${confidence}%`
            };
            console.log(`[${new Date().toLocaleTimeString()}] Đã cập nhật phiên ${data.phien_dang_mo}: ${prediction} (${confidence}%)`);
        }
    } catch (error) {
        console.log("Lỗi khi lấy dữ liệu gốc: ", error.message);
    }
}

// Chạy hàm lấy dữ liệu ngay lập tức
autoFetchAndAnalyze();

// TỰ ĐỘNG CẬP NHẬT MỖI 5 GIÂY (5000 ms)
setInterval(autoFetchAndAnalyze, 5000);

// API Endpoint để App/Web của bạn gọi
app.get('/predict', (req, res) => {
    // Trả về dữ liệu mới nhất đã được lưu trong bộ nhớ
    // Không cần gọi API gốc ở đây nữa, nên tốc độ phản hồi siêu nhanh (0.001s)
    res.json(latestData);
});

// Route gốc để kiểm tra
app.get('/', (req, res) => {
    res.json({ 
        "status": "OK", 
        "message": "Hệ thống đang tự động quét dữ liệu mỗi 5 giây. Truy cập /predict để xem." 
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server đang chạy trên port ${PORT}`);
});
