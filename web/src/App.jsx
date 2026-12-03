import logo from './logo.svg';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import Layout from './components/Layout';
import Landing from './pages/Landing';
import { Login, Signup } from './pages/Auth';
import Kyc from './pages/Kyc';
import Home from './pages/Home';
import Send from './pages/Send';
import Requests from './pages/Requests';
import Cards from './pages/Cards';
import Bills from './pages/Bills';
import Topup from './pages/Topup';
import Usd from './pages/Usd';
import History from './pages/History';
import Insights from './pages/Insights';
import Profile from './pages/Profile';
import AdminOverview from './pages/admin/Overview';
import AdminUsers from './pages/admin/Users';
import AdminTransactions from './pages/admin/Transactions';
import AdminSettings from './pages/admin/Settings';

function Private({ children, admin }) {
  const { me, loading } = useAuth();
  if (loading) return <div className="splash"><img src={logo} alt="" /></div>;
  if (!me) return <Navigate to="/login" replace />;
  if (admin && me.user.role !== 'admin') return <Navigate to="/app" replace />;
  return <Layout>{children}</Layout>;
}

export default function App() {
  const { me } = useAuth();
  const home = me?.user.role === 'admin' ? '/admin' : '/app';
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={me ? <Navigate to={home} /> : <Login />} />
      <Route path="/signup" element={me ? <Navigate to={home} /> : <Signup />} />
      <Route path="/app" element={<Private><Home /></Private>} />
      <Route path="/app/verify" element={<Private><Kyc /></Private>} />
      <Route path="/app/send" element={<Private><Send /></Private>} />
      <Route path="/app/requests" element={<Private><Requests /></Private>} />
      <Route path="/app/cards" element={<Private><Cards /></Private>} />
      <Route path="/app/bills" element={<Private><Bills /></Private>} />
      <Route path="/app/topup" element={<Private><Topup /></Private>} />
      <Route path="/app/usd" element={<Private><Usd /></Private>} />
      <Route path="/app/history" element={<Private><History /></Private>} />
      <Route path="/app/insights" element={<Private><Insights /></Private>} />
      <Route path="/app/profile" element={<Private><Profile /></Private>} />
      <Route path="/admin" element={<Private admin><AdminOverview /></Private>} />
      <Route path="/admin/users" element={<Private admin><AdminUsers /></Private>} />
      <Route path="/admin/transactions" element={<Private admin><AdminTransactions /></Private>} />
      <Route path="/admin/settings" element={<Private admin><AdminSettings /></Private>} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}
