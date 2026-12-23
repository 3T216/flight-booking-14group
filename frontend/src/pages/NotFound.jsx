import { Link } from 'react-router';
import { useTitle } from '../lib/hooks.js';

export default function NotFound() {
  useTitle('Không tìm thấy trang');
  return (
    <div className="card empty">
      <h1>Không tìm thấy trang</h1>
      <p>Đường dẫn này không tồn tại hoặc đã đổi.</p>
      <Link to="/" className="button">Về trang tìm chuyến</Link>
    </div>
  );
}
