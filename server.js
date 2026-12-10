const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();
app.use(cors());

app.get('/', async (req, res) => {
    try {
        // 1. Gọi API gốc
        const apiUrl = "https://api-68-his.doanhtung2010.workers.dev/68gb/md5/his";
        const response = await axios.get(apiUrl, {
            headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0 Safari/537.36"
            }
        });

        const data = response.data;
        
        // 2. Lấy dữ liệu
        const currentOpenSession = data.phien_dang_mo || 0;
        const latestResult = data.latest; 

        if (!latestResult) {
            return res.status(400).json({ error: "Không tìm thấy dữ liệu" });
        }

        // 3. Thuật toán của bạn
        const previousSessionId = latestResult.phien;
        const lastDigitPrevSession = parseInt(previousSessionId.toString().slice(-1));
        const totalDice = latestResult.tong; 
        const calculationResult = totalDice + lastDigitPrevSession;
        
        let prediction = (calculationResult % 2 === 0) ? "TÀI" : "XỈU";
        let confidence = Math.floor(Math.random() * (95 - 70 + 1)) + 70;

        // 4. Trả kết quả
        res.json({
            "status": "success",
            "author": "@nhan161019",
            "game": "68gb md5",
            "du_doan": {
                "phien": currentOpenSession,
                "ket_qua": prediction,
                "do_tin_cay": confidence + "%",
                "chi_tiet": {
                    "phien_truoc": previousSessionId,
                    "tong_3_xi_ngau": totalDice,
                    "so_cuoi": lastDigitPrevSession,
                    "tong_cong": calculationResult
                }
            }
        });

    } catch (error) {
        res.status(500).json({ error: "Lỗi server", detail: error.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server đang chạy trên port ${PORT}`);
});