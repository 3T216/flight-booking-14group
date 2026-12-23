import { Link } from 'react-router';
import { useTitle } from '../lib/hooks.js';

const QUESTIONS = [
  ['Giữ chỗ được bao lâu?', 'Mỗi đơn được giữ 15 phút. Quá hạn mà chưa thanh toán, đơn chuyển sang "Hết hạn" và ghế được trả lại hãng. Mỗi tài khoản giữ tối đa 2 đơn cùng lúc.'],
  ['Tổng tiền gồm những gì?', 'Giá vé, thuế phí, giá ghế và phí dịch vụ, tính cho từng khách trên từng chặng. Giá vé trẻ em bằng 75% và em bé bằng 10% giá người lớn.'],
  ['Hộ chiếu cần còn hạn bao lâu?', 'Ít nhất 6 tháng tính từ ngày bay. Với vé khứ hồi, tính từ ngày về.'],
  ['Vì sao không chọn được ghế hàng 11 và 12?', 'Hai hàng này cạnh lối thoát hiểm nên không bán cho trẻ em, em bé và khách cần hỗ trợ đặc biệt.'],
  ['Đã trả tiền nhưng đơn ghi "Cần xử lý"?', 'Hãng chưa xuất được vé. Nhân viên sẽ liên hệ để đặt lại, hoặc hoàn đủ tiền nếu không đặt lại được. Bạn không cần thanh toán lại.'],
  ['Hủy vé như thế nào?', 'Mở đơn đã xuất vé và chọn Gửi yêu cầu hủy trước giờ khởi hành. Nhân viên xác nhận và hoàn tiền theo điều kiện hạng giá.'],
];

export default function Support() {
  useTitle('Hỗ trợ');
  return (
    <div className="narrow">
      <h1>Hỗ trợ</h1>
      {QUESTIONS.map(([question, answer]) => (
        <details key={question} className="card"><summary>{question}</summary><p>{answer}</p></details>
      ))}
      <p>Cần xem đơn cụ thể? <Link to="/?tab=tra-cuu">Tra cứu bằng mã đơn và email</Link>.</p>
    </div>
  );
}
