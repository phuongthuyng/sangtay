import { lazy, Suspense } from 'react';
import { Outlet, ScrollRestoration, createBrowserRouter, useLocation } from 'react-router';
import { CompareBar } from '@/components/CompareBar';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { MobileNav } from '@/components/MobileNav';
import { RequireAuth } from '@/components/nav';
import { RouteError } from '@/components/RouteError';
import { SlowServerNotice } from '@/components/SlowServerNotice';
import { Toaster } from '@/components/Toaster';
import { Spinner } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useRealtime } from '@/lib/socket';
import Home from '@/pages/Home';
import { About, Help, NotFound, Privacy, Rules, Safety } from '@/pages/Static';

const Search = lazy(() => import('@/pages/Search'));
const ListingDetail = lazy(() => import('@/pages/ListingDetail'));
const PostListing = lazy(() => import('@/pages/PostListing'));
const Auth = lazy(() => import('@/pages/Auth'));
const Chat = lazy(() => import('@/pages/Chat'));
const MyListings = lazy(() => import('@/pages/MyListings'));
const Checkout = lazy(() => import('@/pages/Checkout'));
const OrderSuccess = lazy(() => import('@/pages/OrderSuccess'));
const PaymentGateway = lazy(() => import('@/pages/PaymentGateway'));
const Waybill = lazy(() => import('@/pages/Waybill'));
const Orders = lazy(() => import('@/pages/Orders'));
const WalletPage = lazy(() => import('@/pages/Wallet'));
const Saved = lazy(() => import('@/pages/Saved'));
const SellerProfile = lazy(() => import('@/pages/SellerProfile'));
const Notifications = lazy(() => import('@/pages/Notifications'));
const MyReviews = lazy(() => import('@/pages/MyReviews'));
const AccountLayout = lazy(() => import('@/components/AccountLayout'));
const Compare = lazy(() => import('@/pages/Compare'));
const Wanted = lazy(() => import('@/pages/Wanted'));
const Admin = lazy(() => import('@/pages/Admin'));
const Account = lazy(() => import('@/pages/Account'));
const OrderDetail = lazy(() => import('@/pages/OrderDetail'));
const ForgotPassword = lazy(() => import('@/pages/PasswordReset').then((m) => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => import('@/pages/PasswordReset').then((m) => ({ default: m.ResetPassword })));

function Layout() {
  const { token } = useAuth();
  useRealtime(token);
  const loc = useLocation();
  const authPage = loc.pathname === '/dang-nhap' || loc.pathname === '/dang-ky';
  const noFooter = authPage || loc.pathname.startsWith('/chat') || loc.pathname.startsWith('/dang-tin');
  return (
    <div className="flex min-h-screen flex-col pb-16 md:pb-0">
      {!authPage && <Header />}
      <main className="flex-1">
        <Suspense fallback={<div className="flex justify-center py-24"><Spinner /></div>}>
          <Outlet />
        </Suspense>
      </main>
      {!noFooter && <Footer />}
      <CompareBar />
      <MobileNav />
      <SlowServerNotice />
      <Toaster />
      <ScrollRestoration />
    </div>
  );
}

const authed = (el: React.ReactNode) => <RequireAuth>{el}</RequireAuth>;

export const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/tim-kiem', element: <Search /> },
      { path: '/tin/:slugId', element: <ListingDetail /> },
      { path: '/so-sanh', element: <Compare /> },
      { path: '/can-mua', element: <Wanted /> },
      { path: '/nguoi-ban/:id', element: <SellerProfile /> },
      { path: '/dang-nhap', element: <Auth mode="login" /> },
      { path: '/dang-ky', element: <Auth mode="register" /> },
      { path: '/dang-tin', element: authed(<PostListing />) },
      { path: '/dang-tin/:id', element: authed(<PostListing />) },
      { path: '/chat', element: authed(<Chat />) },
      { path: '/chat/:id', element: authed(<Chat />) },
      { path: '/thanh-toan/:listingId', element: authed(<Checkout />) },
      { path: '/cong-thanh-toan/:id', element: authed(<PaymentGateway />) },
      { path: '/dat-hang-thanh-cong/:id', element: authed(<OrderSuccess />) },
      {
        element: authed(<AccountLayout />),
        children: [
          { path: '/quan-ly-tin', element: <MyListings /> },
          { path: '/don-hang', element: <Orders /> },
          { path: '/vi', element: <WalletPage /> },
          { path: '/tin-da-luu', element: <Saved /> },
          { path: '/danh-gia', element: <MyReviews /> },
          { path: '/thong-bao', element: <Notifications /> },
          { path: '/quan-tri', element: <Admin /> },
          { path: '/tai-khoan', element: <Account /> },
        ],
      },
      { path: '/don-hang/:id', element: authed(<OrderDetail />) },
      { path: '/don-hang/:id/van-don', element: authed(<Waybill />) },
      { path: '/quen-mat-khau', element: <ForgotPassword /> },
      { path: '/dat-lai-mat-khau', element: <ResetPassword /> },
      { path: '/an-toan', element: <Safety /> },
      { path: '/tro-giup', element: <Help /> },
      { path: '/gioi-thieu', element: <About /> },
      { path: '/quy-che', element: <Rules /> },
      { path: '/bao-mat', element: <Privacy /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);
