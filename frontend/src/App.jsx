import { HashRouter, Navigate, Routes, Route } from 'react-router-dom'
import { AuthProvider } from '@/context/AuthContext'
import { BranchProvider } from '@/context/BranchContext'
import { ErrorBoundary } from '@/components/ErrorBoundary'

import { RequirePermission } from '@/components/layout/RequirePermission'
import { ProtectedRoute } from '@/components/layout/ProtectedRoute'
import { AppShell } from '@/components/layout/AppShell'
import Login from '@/pages/Login'
import Dashboard from '@/pages/Dashboard'
import POS from '@/pages/POS'
import InventoryShell from '@/pages/inventory/InventoryShell'
import CategoriesAndExtras from '@/pages/inventory/CategoriesAndExtras'
import ItemsList from '@/pages/inventory/ItemsList'
import PurchaseOrders from '@/pages/inventory/PurchaseOrders'
import TransferOrders from '@/pages/inventory/TransferOrders'
import StockAdjustments from '@/pages/inventory/StockAdjustments'
import InventoryCounts from '@/pages/inventory/InventoryCounts'
import Production from '@/pages/inventory/Production'
import Suppliers from '@/pages/inventory/Suppliers'
import InventoryHistory from '@/pages/inventory/InventoryHistory'
import InventoryValuation from '@/pages/inventory/InventoryValuation'
import Station from '@/pages/floor/Station'
import ServeLayout, { MyNight, ReadyList, TableList } from '@/pages/floor/Serve'
import Bill from '@/pages/floor/Bill'
import OrderPad from '@/pages/floor/OrderPad'
import Closing from '@/pages/floor/Closing'
import ServiceSettings from '@/pages/settings/ServiceSettings'
import { FloorShell } from '@/components/floor/FloorShell'
import { FloorProvider } from '@/context/FloorContext'
import { useAuth } from '@/context/AuthContext'
import { floorHome, isFloorOnly } from '@/lib/floor'
import FinanceShell from '@/pages/finance/FinanceShell'
import Payments from '@/pages/finance/Payments'
import Expenses from '@/pages/finance/Expenses'
import Bills from '@/pages/finance/Bills'
import Accounts from '@/pages/finance/Accounts'
import Entries from '@/pages/finance/Entries'
import Changes from '@/pages/finance/Changes'
import Bank from '@/pages/finance/Bank'
import Reports, { ByCategory, ByDay, ByEmployee, ByItem, ByPaymentType, ByStore, Discounts, Vat } from '@/pages/finance/Reports'
import Customers from '@/pages/Customers'
import CustomersShell from '@/pages/customers/CustomersShell'
import GiftCards from '@/pages/customers/GiftCards'
import Offers from '@/pages/customers/Offers'
import Messages from '@/pages/customers/Messages'
import { GiftPage, StopPage } from '@/pages/public/Gift'
import Shifts from '@/pages/shifts/Shifts'
import PublicMenu from '@/pages/PublicMenu'
import Signup from '@/pages/Signup'
import SettingsShell from '@/pages/settings/SettingsShell'
import Features from '@/pages/settings/Features'
import PaymentTypes from '@/pages/settings/PaymentTypes'
import Loyalty from '@/pages/settings/Loyalty'
import TaxesSettings from '@/pages/settings/TaxesSettings'
import Receipt from '@/pages/settings/Receipt'
import Stores from '@/pages/settings/Stores'
import Software from '@/pages/settings/Software'
import Timetable from '@/pages/staff/Timetable'
import Hiring from '@/pages/staff/Hiring'
import Budget from '@/pages/finance/Budget'
import Work from '@/pages/public/Work'
import StaffShell from '@/pages/staff/StaffShell'
import Employees from '@/pages/staff/Employees'
import AccessRights from '@/pages/staff/AccessRights'
import Records from '@/pages/staff/Records'
import Hours from '@/pages/staff/Hours'
import Leave from '@/pages/staff/Leave'
import Payroll from '@/pages/staff/Payroll'
import Loans from '@/pages/staff/Loans'
import MyWork from '@/pages/MyWork'
import Receipts from '@/pages/Receipts'
import CustomerDisplay from '@/pages/CustomerDisplay'
import ForgotPassword from '@/pages/ForgotPassword'
import ResetPassword from '@/pages/ResetPassword'
import Billing from '@/pages/settings/Billing'
import Approvals from '@/pages/Approvals'
import ApprovalRules from '@/pages/settings/ApprovalRules'
import Alerts from '@/pages/settings/Alerts'
import OnlineSettings from '@/pages/settings/OnlineSettings'
import Tables from '@/pages/settings/Tables'
import Debts from '@/pages/finance/Debts'
import Equipment from '@/pages/finance/Equipment'
import Departments from '@/pages/staff/Departments'
import OnlineOrders from '@/pages/OnlineOrders'
import OrderStatus, { Paid } from '@/pages/OrderStatus'
import Tools from '@/pages/settings/Tools'
import Expiry from '@/pages/inventory/Expiry'
import Serials from '@/pages/inventory/Serials'
import Labels from '@/pages/inventory/Labels'
import PriceLists from '@/pages/customers/PriceLists'
import Prescriptions from '@/pages/tools/Prescriptions'
import Instalments from '@/pages/tools/Instalments'
import Reservations from '@/pages/tools/Reservations'
import { ReservationPage, Reserve } from '@/pages/public/Reserve'
import Welcome from '@/pages/Welcome'
import Quotes from '@/pages/tools/Quotes'
import Jobs from '@/pages/tools/Jobs'
import Deliveries from '@/pages/tools/Deliveries'
import Appointments from '@/pages/tools/Appointments'
import Rooms from '@/pages/tools/Rooms'
import Hotel from '@/pages/hotel/Hotel'
import AddOns from '@/pages/settings/AddOns'
import Website, { WebsiteMessages } from '@/pages/website/Website'
import Site, { SitePreview } from '@/pages/site/Site'
import { ownAddress } from '@/lib/site'
import { Book, VisitPage } from '@/pages/public/Book'
import { HotelBook, StayPage } from '@/pages/public/Hotel'
import QuotePage from '@/pages/public/QuotePage'
import RiderPage from '@/pages/public/RiderPage'
import { TrackDelivery, TrackJob } from '@/pages/public/Follow'
import InsightsShell, { Cash, Overview, SalesForecast, Stock } from '@/pages/Insights'

// Waitresses, barmen and the kitchen get their own simple screens; everyone else gets the full app.
function Shell() { const { staff } = useAuth(); return <FloorProvider>{isFloorOnly(staff) ? <FloorShell /> : <AppShell />}</FloorProvider> }
function Home() { const { staff } = useAuth(); /* a business's own address opens its website */ return isFloorOnly(staff) ? <Navigate to={floorHome(staff)} replace /> : <Dashboard /> }

export default function App() {
  return (
    <ErrorBoundary>
    <AuthProvider>
      <BranchProvider>
      <HashRouter>
        <Routes>
          {ownAddress ? <Route path="/" element={<Site address={ownAddress} />} /> : null}
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/display" element={<CustomerDisplay />} />
          <Route path="/menu/:slug" element={<PublicMenu />} />
          <Route path="/shop/:slug" element={<PublicMenu />} />
          <Route path="/site/:name" element={<Site />} />
          <Route path="/site-preview" element={<SitePreview />} />
          <Route path="/work/:slug" element={<Work />} />
          <Route path="/gift/:token" element={<GiftPage />} />
          <Route path="/stop/:token" element={<StopPage />} />
          <Route path="/order/:id" element={<OrderStatus />} />
          <Route path="/paid" element={<Paid />} />
          <Route path="/quote/:token" element={<QuotePage />} />
          <Route path="/job/:token" element={<TrackJob />} />
          <Route path="/track/:id" element={<TrackDelivery />} />
          <Route path="/book/:slug" element={<Book />} />
          <Route path="/visit/:token" element={<VisitPage />} />
          <Route path="/stay/:slug" element={<HotelBook />} />
          <Route path="/room/:token" element={<StayPage />} />
          <Route path="/reserve/:slug" element={<Reserve />} />
          <Route path="/reservation/:token" element={<ReservationPage />} />
          <Route path="/welcome" element={<ProtectedRoute><RequirePermission any={['inventory']}><Welcome /></RequirePermission></ProtectedRoute>} />
          <Route path="/rider/:token" element={<RiderPage />} />
          <Route
            element={
              <ProtectedRoute>
                <Shell />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<Home />} />
            <Route path="/my-work" element={<MyWork />} />
            <Route path="/approvals" element={<Approvals />} />
            <Route path="/online-orders" element={<RequirePermission any={['sales']}><OnlineOrders /></RequirePermission>} />
            <Route path="/appointments" element={<RequirePermission any={['sales']}><Appointments /></RequirePermission>} />
            <Route path="/website" element={<RequirePermission any={['settings']}><Website /></RequirePermission>} />
            <Route path="/website/messages" element={<RequirePermission any={['sales', 'settings']}><WebsiteMessages /></RequirePermission>} />
            <Route path="/hotel" element={<RequirePermission any={['sales', 'finance']}><Hotel /></RequirePermission>} />
            <Route path="/rooms" element={<RequirePermission any={['sales']}><Rooms /></RequirePermission>} />
            <Route path="/reservations" element={<RequirePermission any={['sales']}><Reservations /></RequirePermission>} />
            <Route path="/instalments" element={<RequirePermission any={['sales', 'finance']}><Instalments /></RequirePermission>} />
            <Route path="/prescriptions" element={<RequirePermission any={['sales']}><Prescriptions /></RequirePermission>} />
            <Route path="/quotes" element={<RequirePermission any={['sales']}><Quotes /></RequirePermission>} />
            <Route path="/jobs" element={<RequirePermission any={['sales']}><Jobs /></RequirePermission>} />
            <Route path="/deliveries" element={<RequirePermission any={['sales']}><Deliveries /></RequirePermission>} />
            <Route path="/insights" element={<RequirePermission any={['finance', 'inventory']}><InsightsShell /></RequirePermission>}>
              <Route index element={<Overview />} />
              <Route path="stock" element={<Stock />} />
              <Route path="sales" element={<SalesForecast />} />
              <Route path="cash" element={<Cash />} />
            </Route>
            <Route path="/receipts" element={<RequirePermission any={['sales', 'finance']}><Receipts /></RequirePermission>} />
            <Route path="/pos" element={<RequirePermission any={['sales']}><POS /></RequirePermission>} />
            <Route path="/inventory" element={<RequirePermission any={['inventory']}><InventoryShell /></RequirePermission>}>
              <Route index element={<ItemsList />} />
              <Route path="categories" element={<CategoriesAndExtras />} />
              <Route path="labels" element={<Labels />} />
              <Route path="purchase-orders" element={<PurchaseOrders />} />
              <Route path="transfer-orders" element={<TransferOrders />} />
              <Route path="adjustments" element={<StockAdjustments />} />
              <Route path="counts" element={<InventoryCounts />} />
              <Route path="production" element={<Production />} />
              <Route path="suppliers" element={<Suppliers />} />
              <Route path="history" element={<InventoryHistory />} />
              <Route path="valuation" element={<InventoryValuation />} />
              <Route path="expiry" element={<Expiry />} />
              <Route path="serials" element={<Serials />} />
            </Route>
            <Route path="/bar-flow" element={<RequirePermission any={['sales', 'bar', 'kitchen']}><Station /></RequirePermission>} />
            <Route path="/serve" element={<RequirePermission any={['serve']}><ServeLayout /></RequirePermission>}>
              <Route index element={<TableList />} />
              <Route path="ready" element={<ReadyList />} />
              <Route path="night" element={<MyNight />} />
              <Route path="bill/:id" element={<Bill />} />
              <Route path="add/:id" element={<OrderPad />} />
              <Route path="new/:label" element={<OrderPad />} />
            </Route>
            <Route path="/closing" element={<RequirePermission any={['sales', 'finance']}><Closing /></RequirePermission>} />
            <Route path="/finance" element={<RequirePermission any={['finance', 'sales']}><FinanceShell /></RequirePermission>}>
              <Route index element={<Payments />} />
              <Route path="reports" element={<RequirePermission any={['finance']}><Reports /></RequirePermission>}>
                <Route index element={<ByDay />} />
                <Route path="by-item" element={<ByItem />} />
                <Route path="by-category" element={<ByCategory />} />
                <Route path="by-employee" element={<ByEmployee />} />
                <Route path="by-payment-type" element={<ByPaymentType />} />
                <Route path="discounts" element={<Discounts />} />
                <Route path="taxes" element={<Vat />} />
                <Route path="by-store" element={<ByStore />} />
              </Route>
              <Route path="expenses" element={<RequirePermission any={['finance']}><Expenses /></RequirePermission>} />
              <Route path="bills" element={<RequirePermission any={['finance']}><Bills /></RequirePermission>} />
              <Route path="debts" element={<RequirePermission any={['finance']}><Debts /></RequirePermission>} />
              <Route path="budget" element={<RequirePermission any={['finance']}><Budget /></RequirePermission>} />
              <Route path="equipment" element={<RequirePermission any={['finance']}><Equipment /></RequirePermission>} />
              <Route path="accounts" element={<RequirePermission any={['finance']}><Accounts /></RequirePermission>} />
              <Route path="changes" element={<RequirePermission any={['finance']}><Changes /></RequirePermission>} />
              <Route path="entries" element={<RequirePermission any={['finance']}><Entries /></RequirePermission>} />
              <Route path="bank" element={<RequirePermission any={['finance']}><Bank /></RequirePermission>} />
            </Route>
            <Route path="/customers" element={<RequirePermission any={['sales']}><CustomersShell /></RequirePermission>}>
              <Route index element={<Customers />} />
              <Route path="prices" element={<PriceLists />} />
              <Route path="gift-cards" element={<GiftCards />} />
              <Route path="offers" element={<Offers />} />
              <Route path="messages" element={<RequirePermission any={['settings']}><Messages /></RequirePermission>} />
            </Route>
            <Route path="/shifts" element={<RequirePermission any={['shifts']}><Shifts /></RequirePermission>} />
            <Route path="/staff" element={<RequirePermission any={['staff', 'payroll']}><StaffShell /></RequirePermission>}>
              <Route index element={<Employees />} />
              <Route path="roles" element={<AccessRights />} />
              <Route path="records" element={<Records />} />
              <Route path="departments" element={<Departments />} />
              <Route path="time" element={<Hours />} />
              <Route path="timetable" element={<Timetable />} />
              <Route path="hiring" element={<Hiring />} />
              <Route path="leave" element={<Leave />} />
              <Route path="payroll" element={<Payroll />} />
              <Route path="loans" element={<Loans />} />
            </Route>
            <Route path="/settings" element={<RequirePermission any={['settings']}><SettingsShell /></RequirePermission>}>
              <Route index element={<Features />} />
              <Route path="payment-types" element={<PaymentTypes />} />
              <Route path="loyalty" element={<Loyalty />} />
              <Route path="taxes" element={<TaxesSettings />} />
              <Route path="receipt" element={<Receipt />} />
              <Route path="software" element={<Software />} />
              <Route path="billing" element={<Billing />} />
              <Route path="stores" element={<Stores />} />
              <Route path="approvals" element={<ApprovalRules />} />
              <Route path="alerts" element={<Alerts />} />
              <Route path="online" element={<OnlineSettings />} />
              <Route path="shop" element={<Navigate to="/website" replace />} />
              <Route path="tables" element={<Tables />} />
              <Route path="service" element={<ServiceSettings />} />
              <Route path="tools" element={<Tools />} />
              <Route path="add-ons" element={<AddOns />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
      </BranchProvider>
    </AuthProvider>
    </ErrorBoundary>
  )
}
