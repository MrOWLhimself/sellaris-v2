import { lazy, Suspense } from 'react'
import { HashRouter, Navigate, Routes, Route } from 'react-router-dom'
import { AuthProvider } from '@/context/AuthContext'
import { BranchProvider } from '@/context/BranchContext'
import { ErrorBoundary } from '@/components/ErrorBoundary'

import { RequirePermission } from '@/components/layout/RequirePermission'
import { ProtectedRoute } from '@/components/layout/ProtectedRoute'
import { AppShell } from '@/components/layout/AppShell'
import Login from '@/pages/Login'
import { FloorShell } from '@/components/floor/FloorShell'
import { FloorProvider } from '@/context/FloorContext'
import { useAuth } from '@/context/AuthContext'
import { isFloorOnly } from '@/lib/floor'
import { homePath } from '@/lib/modules'
import { ownAddress } from '@/lib/site'

// Each page is fetched when it is first opened, so the first visit is quick. The rest is saved in the background for later.
// After an update the old files are gone: load the new version once instead of failing.
const page = (load, name = 'default') => lazy(() => load().then((m) => ({ default: m[name] })).catch((e) => {
  const last = Number(sessionStorage.getItem('sellaris-reloaded') || 0)
  if (navigator.onLine && Date.now() - last > 60000) { sessionStorage.setItem('sellaris-reloaded', Date.now()); window.location.reload(); return new Promise(() => {}) }
  throw e
}))
const Dashboard = page(() => import('@/pages/Dashboard'))
const Businesses = page(() => import('@/pages/Businesses'))
const AddBusiness = page(() => import('@/pages/Businesses'), 'AddBusiness')
const OpenBusiness = page(() => import('@/pages/Businesses'), 'OpenBusiness')
const POS = page(() => import('@/pages/POS'))
const InventoryShell = page(() => import('@/pages/inventory/InventoryShell'))
const CategoriesAndExtras = page(() => import('@/pages/inventory/CategoriesAndExtras'))
const ItemsList = page(() => import('@/pages/inventory/ItemsList'))
const PurchaseOrders = page(() => import('@/pages/inventory/PurchaseOrders'))
const TransferOrders = page(() => import('@/pages/inventory/TransferOrders'))
const StockAdjustments = page(() => import('@/pages/inventory/StockAdjustments'))
const InventoryCounts = page(() => import('@/pages/inventory/InventoryCounts'))
const Production = page(() => import('@/pages/inventory/Production'))
const Suppliers = page(() => import('@/pages/inventory/Suppliers'))
const InventoryHistory = page(() => import('@/pages/inventory/InventoryHistory'))
const InventoryValuation = page(() => import('@/pages/inventory/InventoryValuation'))
const Station = page(() => import('@/pages/floor/Station'))
const ServeLayout = page(() => import('@/pages/floor/Serve'))
const MyNight = page(() => import('@/pages/floor/Serve'), 'MyNight')
const ReadyList = page(() => import('@/pages/floor/Serve'), 'ReadyList')
const TableList = page(() => import('@/pages/floor/Serve'), 'TableList')
const Bill = page(() => import('@/pages/floor/Bill'))
const OrderPad = page(() => import('@/pages/floor/OrderPad'))
const Closing = page(() => import('@/pages/floor/Closing'))
const ServiceSettings = page(() => import('@/pages/settings/ServiceSettings'))
const FinanceShell = page(() => import('@/pages/finance/FinanceShell'))
const Payments = page(() => import('@/pages/finance/Payments'))
const Expenses = page(() => import('@/pages/finance/Expenses'))
const Bills = page(() => import('@/pages/finance/Bills'))
const Accounts = page(() => import('@/pages/finance/Accounts'))
const Entries = page(() => import('@/pages/finance/Entries'))
const Changes = page(() => import('@/pages/finance/Changes'))
const Bank = page(() => import('@/pages/finance/Bank'))
const Reports = page(() => import('@/pages/finance/Reports'))
const ByCategory = page(() => import('@/pages/finance/Reports'), 'ByCategory')
const SalesSummary = page(() => import('@/pages/finance/SalesSummary'))
const ByEmployee = page(() => import('@/pages/finance/Reports'), 'ByEmployee')
const ByItem = page(() => import('@/pages/finance/Reports'), 'ByItem')
const ByPaymentType = page(() => import('@/pages/finance/Reports'), 'ByPaymentType')
const ByStore = page(() => import('@/pages/finance/Reports'), 'ByStore')
const Discounts = page(() => import('@/pages/finance/Reports'), 'Discounts')
const Vat = page(() => import('@/pages/finance/Reports'), 'Vat')
const Customers = page(() => import('@/pages/Customers'))
const CustomersShell = page(() => import('@/pages/customers/CustomersShell'))
const Packages = page(() => import('@/pages/customers/Packages'))
const GiftCards = page(() => import('@/pages/customers/GiftCards'))
const Offers = page(() => import('@/pages/customers/Offers'))
const Messages = page(() => import('@/pages/customers/Messages'))
const GiftPage = page(() => import('@/pages/public/Gift'), 'GiftPage')
const StopPage = page(() => import('@/pages/public/Gift'), 'StopPage')
const Shifts = page(() => import('@/pages/shifts/Shifts'))
const PublicMenu = page(() => import('@/pages/PublicMenu'))
const Signup = page(() => import('@/pages/Signup'))
const SettingsShell = page(() => import('@/pages/settings/SettingsShell'))
const Features = page(() => import('@/pages/settings/Features'))
const PaymentTypes = page(() => import('@/pages/settings/PaymentTypes'))
const Loyalty = page(() => import('@/pages/settings/Loyalty'))
const TaxesSettings = page(() => import('@/pages/settings/TaxesSettings'))
const Receipt = page(() => import('@/pages/settings/Receipt'))
const Stores = page(() => import('@/pages/settings/Stores'))
const Software = page(() => import('@/pages/settings/Software'))
const Timetable = page(() => import('@/pages/staff/Timetable'))
const Hiring = page(() => import('@/pages/staff/Hiring'))
const Budget = page(() => import('@/pages/finance/Budget'))
const Work = page(() => import('@/pages/public/Work'))
const StaffShell = page(() => import('@/pages/staff/StaffShell'))
const Employees = page(() => import('@/pages/staff/Employees'))
const AccessRights = page(() => import('@/pages/staff/AccessRights'))
const Records = page(() => import('@/pages/staff/Records'))
const Hours = page(() => import('@/pages/staff/Hours'))
const Leave = page(() => import('@/pages/staff/Leave'))
const Payroll = page(() => import('@/pages/staff/Payroll'))
const Tasks = page(() => import('@/pages/staff/Tasks'))
const Queries = page(() => import('@/pages/staff/Queries'))
const Loans = page(() => import('@/pages/staff/Loans'))
const MyWork = page(() => import('@/pages/MyWork'))
const MyBookings = page(() => import('@/pages/MyBookings'))
const Receipts = page(() => import('@/pages/Receipts'))
const CustomerDisplay = page(() => import('@/pages/CustomerDisplay'))
const ForgotPassword = page(() => import('@/pages/ForgotPassword'))
const ResetPassword = page(() => import('@/pages/ResetPassword'))
const Billing = page(() => import('@/pages/settings/Billing'))
const Approvals = page(() => import('@/pages/Approvals'))
const ApprovalRules = page(() => import('@/pages/settings/ApprovalRules'))
const Alerts = page(() => import('@/pages/settings/Alerts'))
const OnlineSettings = page(() => import('@/pages/settings/OnlineSettings'))
const Tables = page(() => import('@/pages/settings/Tables'))
const Debts = page(() => import('@/pages/finance/Debts'))
const Equipment = page(() => import('@/pages/finance/Equipment'))
const Departments = page(() => import('@/pages/staff/Departments'))
const OnlineOrders = page(() => import('@/pages/OnlineOrders'))
const OrderStatus = page(() => import('@/pages/OrderStatus'))
const Paid = page(() => import('@/pages/OrderStatus'), 'Paid')
const Tools = page(() => import('@/pages/settings/Tools'))
const Expiry = page(() => import('@/pages/inventory/Expiry'))
const Serials = page(() => import('@/pages/inventory/Serials'))
const Labels = page(() => import('@/pages/inventory/Labels'))
const PriceLists = page(() => import('@/pages/customers/PriceLists'))
const Prescriptions = page(() => import('@/pages/tools/Prescriptions'))
const Instalments = page(() => import('@/pages/tools/Instalments'))
const Reservations = page(() => import('@/pages/tools/Reservations'))
const ReservationPage = page(() => import('@/pages/public/Reserve'), 'ReservationPage')
const Reserve = page(() => import('@/pages/public/Reserve'), 'Reserve')
const Welcome = page(() => import('@/pages/Welcome'))
const HotelSetup = page(() => import('@/pages/HotelSetup'))
const Quotes = page(() => import('@/pages/tools/Quotes'))
const Jobs = page(() => import('@/pages/tools/Jobs'))
const Deliveries = page(() => import('@/pages/tools/Deliveries'))
const Appointments = page(() => import('@/pages/tools/Appointments'))
const Rooms = page(() => import('@/pages/tools/Rooms'))
const Hotel = page(() => import('@/pages/hotel/Hotel'))
const AddOns = page(() => import('@/pages/settings/AddOns'))
const Website = page(() => import('@/pages/website/Website'))
const WebsiteMessages = page(() => import('@/pages/website/Website'), 'WebsiteMessages')
const Site = page(() => import('@/pages/site/Site'))
const SitePreview = page(() => import('@/pages/site/Site'), 'SitePreview')
const Book = page(() => import('@/pages/public/Book'), 'Book')
const VisitPage = page(() => import('@/pages/public/Book'), 'VisitPage')
const HotelBook = page(() => import('@/pages/public/Hotel'), 'HotelBook')
const StayPage = page(() => import('@/pages/public/Hotel'), 'StayPage')
const QuotePage = page(() => import('@/pages/public/QuotePage'))
const RiderPage = page(() => import('@/pages/public/RiderPage'))
const TrackDelivery = page(() => import('@/pages/public/Follow'), 'TrackDelivery')
const TrackJob = page(() => import('@/pages/public/Follow'), 'TrackJob')
const InsightsShell = page(() => import('@/pages/Insights'))
const Cash = page(() => import('@/pages/Insights'), 'Cash')
const Overview = page(() => import('@/pages/Insights'), 'Overview')
const SalesForecast = page(() => import('@/pages/Insights'), 'SalesForecast')
const Stock = page(() => import('@/pages/Insights'), 'Stock')

// Waitresses, barmen and the kitchen get their own simple screens; everyone else gets the full app.
function Shell() { const { staff } = useAuth(); return <FloorProvider>{isFloorOnly(staff) ? <FloorShell /> : <AppShell />}</FloorProvider> }
function Home() { const { staff } = useAuth(); const to = homePath(staff); return to === '/' ? <Dashboard /> : <Navigate to={to} replace /> }

export default function App() {
  return (
    <ErrorBoundary>
    <AuthProvider>
      <BranchProvider>
      <HashRouter>
        <Suspense fallback={<div className="min-h-dvh flex items-center justify-center text-[14px] text-[#64748B]">Loading…</div>}>
        <Routes>
          {/* a business's own address opens its website */}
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
          <Route path="/hotel-setup" element={<ProtectedRoute><RequirePermission any={['settings']}><HotelSetup /></RequirePermission></ProtectedRoute>} />
          <Route path="/welcome" element={<ProtectedRoute><RequirePermission any={['inventory']}><Welcome /></RequirePermission></ProtectedRoute>} />
          <Route path="/businesses/new" element={<ProtectedRoute><AddBusiness /></ProtectedRoute>} />
          <Route path="/open/:tenant/*" element={<ProtectedRoute><OpenBusiness /></ProtectedRoute>} />
          <Route path="/rider/:token" element={<RiderPage />} />
          <Route
            element={
              <ProtectedRoute>
                <Shell />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<Home />} />
            <Route path="/businesses" element={<Businesses />} />
            <Route path="/my-work" element={<MyWork />} />
            <Route path="/my-bookings" element={<RequirePermission any={['own_bookings', 'bookings', 'sales']} tool="appointments"><MyBookings /></RequirePermission>} />
            <Route path="/approvals" element={<Approvals />} />
            <Route path="/online-orders" element={<RequirePermission any={['sales']}><OnlineOrders /></RequirePermission>} />
            <Route path="/appointments" element={<RequirePermission any={['bookings']} tool="appointments"><Appointments /></RequirePermission>} />
            <Route path="/website" element={<RequirePermission any={['settings']}><Website /></RequirePermission>} />
            <Route path="/website/messages" element={<RequirePermission any={['sales', 'settings']}><WebsiteMessages /></RequirePermission>} />
            <Route path="/hotel" element={<RequirePermission any={['bookings', 'finance']} tool="hotelpass"><Hotel /></RequirePermission>} />
            <Route path="/rooms" element={<RequirePermission any={['bookings']} tool="rooms"><Rooms /></RequirePermission>} />
            <Route path="/reservations" element={<RequirePermission any={['bookings']} tool="reservations"><Reservations /></RequirePermission>} />
            <Route path="/instalments" element={<RequirePermission any={['sales', 'finance']} tool="instalments"><Instalments /></RequirePermission>} />
            <Route path="/prescriptions" element={<RequirePermission any={['pharmacy']} tool="pharmacy"><Prescriptions /></RequirePermission>} />
            <Route path="/quotes" element={<RequirePermission any={['jobs', 'finance']} tool="quotes"><Quotes /></RequirePermission>} />
            <Route path="/jobs" element={<RequirePermission any={['jobs']} tool="jobs"><Jobs /></RequirePermission>} />
            <Route path="/deliveries" element={<RequirePermission any={['jobs']} tool="deliveries"><Deliveries /></RequirePermission>} />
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
                <Route index element={<SalesSummary />} />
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
            <Route path="/customers" element={<RequirePermission any={['customers']}><CustomersShell /></RequirePermission>}>
              <Route index element={<Customers />} />
              <Route path="prices" element={<PriceLists />} />
              <Route path="packages" element={<Packages />} />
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
              <Route path="tasks" element={<Tasks />} />
              <Route path="queries" element={<Queries />} />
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
        </Suspense>
      </HashRouter>
      </BranchProvider>
    </AuthProvider>
    </ErrorBoundary>
  )
}
