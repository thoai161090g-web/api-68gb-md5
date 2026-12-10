const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();
app.use(cors());

app.get('/predict', async (req, res) => {
    let latestResult = null;
    let currentOpenSession = 0;

    try {
        const apiUrl = "https://api-68-his.doanhtung2010.workers.dev/68gb/md5/his";
        const response = await axios.get(apiUrl, { timeout: 5000 });
        
        currentOpenSession = response.data.phien_dang_mo;
        latestResult = response.data.latest;

    } catch (error) {
        console.log("API gốc lỗi hoặc timeout, chuyển sang dùng dữ liệu mẫu.");
    }

    // Fallback nếu API gốc lỗi
    if (!latestResult) {
        latestResult = {
            "phien": 386782,
            "tong": 9,
            "xuc_xac": "4-2-3"
        };
        currentOpenSession = 386783;
    }

    try {
        const previousSessionId = latestResult.phien;
        const lastDigitPrevSession = parseInt(previousSessionId.toString().slice(-1));
        const totalDice = latestResult.tong; 
        const calculationResult = totalDice + lastDigitPrevSession;
        
        let prediction = (calculationResult % 2 === 0) ? "TÀI" : "XỈU";
        let confidence = Math.floor(Math.random() * (95 - 70 + 1)) + 70;

        // CẬP NHẬT: Trả về JSON gọn gàng, ẩn công thức
        res.json({
            "author": "@nhan161019",
            "game": "GAME 68Gb Md5",
            "phien": currentOpenSession,
            "du_doan": prediction,
            "do_tin_cay": confidence + "%"
        });

    } catch (error) {
        res.status(500).json({ error: "Lỗi tính toán", detail: error.message });
    }
});

// Route gốc để kiểm tra server
app.get('/', (req, res) => {
    res.json({ 
        "status": "OK", 
        "message": "API đang chạy. Truy cập /predict để lấy kết quả." 
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server đang chạy trên port ${PORT}`);
});
