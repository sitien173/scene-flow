import {AbsoluteFill} from 'remotion';
import {Dashboard} from '../theme/components';

export function DashboardScene() {
  return (
    <AbsoluteFill>
      <div className="wrap" id="w-dashboard">
        <Dashboard
          panels={[
            {title: 'Doanh thu', value: '128 tr', at: 'dashboard-a'},
            {title: 'Đơn hàng', value: '420', at: 'dashboard-b'},
            {title: 'Tốc độ', value: '1.2s', at: 'dashboard-c'},
          ]}
        />
      </div>
    </AbsoluteFill>
  );
}
