import { Route, Routes } from 'react-router-dom';
import PortalLayout, { RequireAuth } from './PortalLayout.jsx';
import Login, { Setup } from './Login.jsx';
import Dashboard from './Dashboard.jsx';
import Bills from './Bills.jsx';
import BillForm from './BillForm.jsx';
import BillView from './BillView.jsx';
import BillsPrint from './BillsPrint.jsx';
import Parties from './Parties.jsx';
import Products from './Products.jsx';
import GalleryAdmin from './GalleryAdmin.jsx';
import Inquiries from './Inquiries.jsx';
import Users from './Users.jsx';
import Settings from './Settings.jsx';

export default function PortalRoutes() {
  return (
    <Routes>
      <Route path="login" element={<Login />} />
      <Route path="setup" element={<Setup />} />
      <Route path="bills/print" element={<RequireAuth><BillsPrint /></RequireAuth>} />
      <Route element={<RequireAuth><PortalLayout /></RequireAuth>}>
        <Route index element={<Dashboard />} />
        <Route path="bills" element={<Bills />} />
        <Route path="bills/new" element={<BillForm />} />
        <Route path="bills/:id" element={<BillView />} />
        <Route path="bills/:id/edit" element={<BillForm />} />
        <Route path="parties" element={<Parties />} />
        <Route path="products" element={<Products />} />
        <Route path="gallery" element={<GalleryAdmin />} />
        <Route path="inquiries" element={<Inquiries />} />
        <Route path="users" element={<Users />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<div className="card">Page not found.</div>} />
      </Route>
    </Routes>
  );
}
