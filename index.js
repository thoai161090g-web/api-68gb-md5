export default {
  async fetch(request, env, ctx) {
    // Xử lý CORS để có thể gọi từ trình duyệt hoặc app khác
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, HEAD, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    try {
      // 1. Gọi API gốc để lấy dữ liệu phiên hiện tại
      const apiUrl = "https://api-68-his.doanhtung2010.workers.dev/68gb/md5/his";
      
      const response = await fetch(apiUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        }
      });

      if (!response.ok) {
        throw new Error(`API gốc trả về lỗi: ${response.status}`);
      }

      const data = await response.json();

      // 2. Lấy thông tin phiên hiện tại từ API gốc (Dựa theo ảnh của bạn)
      // Trong ảnh: phiên đang mở là 386783, phiên vừa xong là 386782 (latest)
      // Chúng ta sẽ dự đoán cho phiên TIẾP THEO (386783)
      
      const currentOpenSession = data.phien_dang_mo || 386783; // ID phiên đang mở
      const latestResult = data.latest; // Kết quả phiên vừa xong

      if (!latestResult) {
        return new Response(JSON.stringify({ error: "Không tìm thấy dữ liệu phiên trước đó" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      // 3. ÁP DỤNG THUẬT TOÁN CỦA BẠN
      // Ví dụ: Phiên 123456, tổng 3 xí ngầu là 11. Lấy 11 + 6 (số cuối phiên) = 17
      // 17 là số lẻ -> Dự đoán Xỉu (theo quy ước của bạn: chẵn tài, lẻ xỉu)
      
      const lastDigitOfSession = parseInt(currentOpenSession.toString().slice(-1)); 
      // Lưu ý: Bạn muốn cộng với phiên nào? Phiên đang mở (để dự đoán) hay phiên trước?
      // Theo ví dụ của bạn: "phiên 123456 tổng 3 xí ngầu là 11 thì lấy 11+6". 
      // 6 là số cuối của phiên 123456. Vậy ta lấy tổng của phiên TRƯỚC + số cuối của phiên TRƯỚC để dự đoán phiên SAU? 
      // Hay lấy tổng phiên trước + số cuối phiên hiện tại? Tôi sẽ làm theo logic chuẩn: Lấy kết quả phiên trước + số cuối phiên trước (hoặc phiên hiện tại tùy bạn muốn).
      
      // Code dưới đây lấy: Tổng xí ngầu phiên trước + Số cuối của phiên TRƯỚC ĐÓ (giống hệt ví dụ của bạn)
      const previousSessionId = latestResult.phien;
      const lastDigitPrevSession = parseInt(previousSessionId.toString().slice(-1));
      
      // Tổng 3 xí ngầu (d1 + d2 + d3) hoặc lấy trực tiếp trường "tong" từ API
      const totalDice = latestResult.tong; 
      
      // Tính toán theo công thức của bạn
      const calculationResult = totalDice + lastDigitPrevSession;
      
      let prediction = "";
      let resultType = "";
      
      if (calculationResult % 2 === 0) {
        prediction = "TÀI";
        resultType = "chan"; // Chẵn
      } else {
        prediction = "XỈU";
        resultType = "le"; // Lẻ
      }

      // 4. Random độ tin cậy (từ 70% đến 95%)
      const confidence = Math.floor(Math.random() * (95 - 70 + 1)) + 70;

      // 5. Trả về kết quả JSON theo yêu cầu
      const resultData = {
        "status": "success",
        "author": "@nhan161019",
        "game": "68gb md5",
        "phan_tich": {
          "phien_truoc": previousSessionId,
          "tong_xi_ngau": totalDice,
          "so_cuoi_phien": lastDigitPrevSession,
          "phep_tinh": `${totalDice} + ${lastDigitPrevSession} = ${calculationResult}`,
          "chan_le": resultType === "chan" ? "Chẵn" : "Lẻ"
        },
        "du_doan": {
          "phien_hien_tai": currentOpenSession,
          "du_doan": prediction,
          "do_tin_cay": `${confidence}%`
        }
      };

      return new Response(JSON.stringify(resultData, null, 2), {
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });

    } catch (error) {
      return new Response(JSON.stringify({ 
        "status": "error", 
        "message": "Lỗi xử lý dữ liệu", 
        "detail": error.message 
      }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }
  }
};
