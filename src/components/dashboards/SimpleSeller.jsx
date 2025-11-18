import React, { useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { AuthContext } from '../../App';
import { useUsers } from '../../context/UserContext';
import PropTypes from 'prop-types';
import { applyTheme } from './theme-utils';
import { useWebSocket } from '../../hooks/useWebSocket';
import WebhookManager from '../WebhookManager';
import GenericWebhookDashboard from '../../features/webhooks-generic/components/GenericWebhookDashboard';
import ProductsPage from '../Products/ProductsPage';
import { OrdersDashboard } from '../../features/orders';
import './dashboard.css';
import './dashboard-themes.css'; // Added theme variables
import './new-dashboard-layout.css';
import './shop-selector.css';
import './submenu-fixes.css';
import './header-fixes.css';
import './welcome-modal.css';
import './kpi-cards.css';
import './empty-data.css';
import './improved-layout.css'; // Using improved layout CSS
import './theme-toggle.css'; // Theme toggle switch styles
import './profile-dropdown.css'; // Profile dropdown styles
import './date-picker.css'; // Date picker modal styles
import './sidebar-menu.css'; // Enhanced sidebar menu with dropdowns
import './section-styles.css'; // Section styles for route content
import './empty-section.css'; // Styles for empty sections
import 'font-awesome/css/font-awesome.min.css'; // Import Font Awesome for icons
import ShopifyConnectionModal from '../ShopifyConnectionModal';

function SellerDashboard({ data }) {
  const { logout, userData, userRole } = useContext(AuthContext);
  const { preferences, setTheme, userDetails } = useUsers();
  const navigate = useNavigate();
  const { route } = useParams();
  const location = useLocation();
  
  // Shopify integration state
  const [showShopifyModal, setShowShopifyModal] = useState(false);
  const [shopifyConnection, setShopifyConnection] = useState(null);
  const [shopifyConnections, setShopifyConnections] = useState([]);
  const [loadingConnections, setLoadingConnections] = useState(false);
  const [syncingShops, setSyncingShops] = useState({}); // Track syncing state per shop
  const [autoSyncActive, setAutoSyncActive] = useState(() => {
    // Load auto-sync preference from localStorage (default: true)
    const saved = localStorage.getItem('autoSyncActive');
    return saved === null ? true : saved === 'true';
  });
  const [lastAutoSync, setLastAutoSync] = useState(null); // Track last auto-sync time
  const [syncInterval, setSyncInterval] = useState(() => {
    // Load sync interval from localStorage (default: 10 minutes)
    const saved = localStorage.getItem('syncInterval');
    return saved ? JSON.parse(saved) : { value: 10, unit: 'min' };
  });
  const [showSyncSettings, setShowSyncSettings] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0); // Trigger to force re-fetch products
  
  // Save auto-sync preference to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('autoSyncActive', autoSyncActive);
  }, [autoSyncActive]);
  
  // Save sync interval to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('syncInterval', JSON.stringify(syncInterval));
  }, [syncInterval]);
  
  // Close sync settings dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showSyncSettings && !event.target.closest('[data-sync-settings]')) {
        setShowSyncSettings(false);
      }
    };
    
    if (showSyncSettings) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showSyncSettings]);
  
  // Set active menu item based on current URL path when component mounts
  useEffect(() => {
    // Use the full path after /dashboard/ as the active menu item
    const fullPath = location.pathname.replace('/dashboard/', '').replace('/dashboard', '');
    const menuRoute = fullPath || 'overview';
    
    if (menuRoute) {
      setActiveMenuItem(menuRoute);
      
      // Also set the appropriate tab
      if (menuRoute === 'overview' || menuRoute === 'home') {
        setActiveTab('overview');
      } else if (menuRoute === 'performance') {
        setActiveTab('performance');
      } else {
        setActiveTab('overview');
      }
      
      // Open appropriate submenu if it's a submenu route
      if (menuRoute.startsWith('products') || menuRoute.startsWith('create') || menuRoute.startsWith('edit-product')) {
        setProductsSubmenuOpen(true);
      } else if (menuRoute.startsWith('orders')) {
        setOrdersSubmenuOpen(true);
      } else if (menuRoute.startsWith('statistics')) {
        setStatisticsSubmenuOpen(true);
      } else if (menuRoute.startsWith('shop')) {
        setShopSubmenuOpen(true);
      } else if (menuRoute === 'generic-webhooks' || menuRoute.startsWith('apps')) {
        setAppsSubmenuOpen(true);
      }
    }
  }, [location.pathname]);
  
  // State for welcome modal - only show if user hasn't seen it before
  const [showWelcomeModal, setShowWelcomeModal] = useState(() => {
    const hasSeenWelcome = localStorage.getItem('hasSeenWelcomeModal');
    return hasSeenWelcome !== 'true';
  });
  
  // State for active tab and time filter
  const [activeTab, setActiveTab] = useState('overview');
  const [activeTimeFilter, setActiveTimeFilter] = useState('all');
  const [activeChartFilter, setActiveChartFilter] = useState('daily');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [dateRange, setDateRange] = useState({
    startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 days ago
    endDate: new Date()
  });
  
  // State for sidebar and shop selection
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [selectedShop, setSelectedShop] = useState(() => {
    // Load from localStorage or default to null (will be set when shops load)
    const saved = localStorage.getItem('selectedShop');
    if (!saved || saved === 'null') return null;
    // Keep as-is - shop IDs can be either numbers (legacy) or strings (STR-XXXXXX format)
    // Don't parseInt - this breaks string shop IDs like 'STR-D9D3C4'
    return saved === 'all' ? 'all' : saved;
  });
  const [shopsSubmenuOpen, setShopsSubmenuOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  
  // State for sidebar menu dropdowns
  const [productsSubmenuOpen, setProductsSubmenuOpen] = useState(false);
  const [ordersSubmenuOpen, setOrdersSubmenuOpen] = useState(false);
  const [statisticsSubmenuOpen, setStatisticsSubmenuOpen] = useState(false);
  const [shopSubmenuOpen, setShopSubmenuOpen] = useState(false);
  const [appsSubmenuOpen, setAppsSubmenuOpen] = useState(false);
  
  // State for active menu item
  const [activeMenuItem, setActiveMenuItem] = useState('overview');
  
  // Use ref to always have current activeMenuItem value (avoids stale closure in callbacks)
  const activeMenuItemRef = useRef(activeMenuItem);
  useEffect(() => {
    activeMenuItemRef.current = activeMenuItem;
  }, [activeMenuItem]);
  
  // WebSocket ref to prevent duplicate connections
  const wsRef = useRef(null);
  
  // State for product creation form
  const [productCategories, setProductCategories] = useState([]);
  const [productFormData, setProductFormData] = useState({
    name: '',
    description: '',
    category_id: '',
    shop_id: '',
    purchasing_price: '',
    selling_price: '',
    sku: '',
    size: '',
    weight_grams: '',
    creative_link: '',
    landing_page_link: '',
    status: 'active',
    images: [],
    variants: []
  });
  const [isSubmittingProduct, setIsSubmittingProduct] = useState(false);
  const [productSubmitMessage, setProductSubmitMessage] = useState(null);
  
  // State for products list
  const [products, setProducts] = useState([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [productsError, setProductsError] = useState(null);
  
  // State for inventory management
  const [inventory, setInventory] = useState([]);
  const [isLoadingInventory, setIsLoadingInventory] = useState(false);
  const [inventoryError, setInventoryError] = useState(null);
  const [editingInventory, setEditingInventory] = useState({}); // Track which products are being edited
  const [syncingInventory, setSyncingInventory] = useState(false);
  const [selectedInventoryItems, setSelectedInventoryItems] = useState(new Set());
  const [isMassEditing, setIsMassEditing] = useState(false);
  const [massEditValues, setMassEditValues] = useState({ quantity: '', threshold: '', fulfillmentType: '' });
  
  // WebSocket for live inventory updates
  const wsUrl = 'ws://localhost:5000';
  const { isConnected, subscribe, unsubscribe } = useWebSocket(wsUrl, {
    reconnectOnClose: true,
    reconnectInterval: 2000,
    debug: true
  });
  
  // State for pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [totalProducts, setTotalProducts] = useState(0);
  
  // State for product actions menu
  const [openMenuProductId, setOpenMenuProductId] = useState(null);
  
  // State for bulk selection
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [selectAll, setSelectAll] = useState(false);
  
  // State for image upload
  const [selectedImages, setSelectedImages] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  
  // State for product view modal
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [loadingProductDetails, setLoadingProductDetails] = useState(false);
  const [selectedMainImage, setSelectedMainImage] = useState(null); // For image viewer
  
  // State for SKU conflict resolution
  const [skuConflicts, setSkuConflicts] = useState([]);
  const [showConflictModal, setShowConflictModal] = useState(false);
  const [conflictResolutions, setConflictResolutions] = useState({});
  const [pendingSyncShopId, setPendingSyncShopId] = useState(null);
  
  // State for shop creation form
  const [shopFormData, setShopFormData] = useState({
    name: '',
    description: '',
    phone: '',
    country: '',
    state: '',
    city: '',
    street_address: '',
    logo: null,
    facebook: '',
    instagram: '',
    linkedin: '',
    tiktok: '',
    twitter: '',
    viber: '',
    whatsapp: '',
    youtube: '',
    commercial_register_id: '',
    registration_article: '',
    tax_id: '',
    statistical_id: ''
  });
  const [shopLogoPreview, setShopLogoPreview] = useState(null);
  const [isSubmittingShop, setIsSubmittingShop] = useState(false);
  const [shopSubmitMessage, setShopSubmitMessage] = useState(null);
  
  // State for shops list
  const [userShops, setUserShops] = useState([]);
  const [isLoadingShops, setIsLoadingShops] = useState(false);
  const [shopsError, setShopsError] = useState(null);
  const [currentShopId, setCurrentShopId] = useState(() => {
    // Load from localStorage
    const saved = localStorage.getItem('currentShopId');
    return saved ? parseInt(saved) : null;
  });
  
  // Location data from database
  const [countries, setCountries] = useState([]);
  const [states, setStates] = useState([]);
  const [cities, setCities] = useState([]);
  const [loadingLocations, setLoadingLocations] = useState(false);
  
  // Autocomplete suggestions
  const [stateSuggestions, setStateSuggestions] = useState([]);
  const [citySuggestions, setCitySuggestions] = useState([]);
  const [showStateSuggestions, setShowStateSuggestions] = useState(false);
  const [showCitySuggestions, setShowCitySuggestions] = useState(false);
  
  // Process dashboard data from API or use default mock data
  const dashboardData = data?.stats || data?.first_name ? {
    ...data,  // Copy all properties from the API response
    // Ensure these collections exist even if API doesn't provide them
    topConfirmedProducts: data.topConfirmedProducts || [],
    topDeliveredProducts: data.topDeliveredProducts || [],
    outOfStockProducts: data.outOfStockProducts || [],
    topStates: data.topStates || [],
    // Don't override the profile if it came from API
    profile: data.profile || {
      name: data.first_name ? `${data.first_name} ${data.last_name || ''}`.trim() : 
            userDetails?.displayName || userData?.name || userData?.username || 'User',
      fullName: data.first_name ? `${data.first_name} ${data.last_name || ''}`.trim() : 
               userDetails?.displayName || userData?.name || 'User',
      roleName: data.role_name || data.role_type || userRole || 'Seller',
      lastLogin: data.last_login || new Date().toISOString()
    },
    stats: {
      ...(data.stats || {}),
    }
  } : {
    // Match the structure of the real data from API
    first_name: 'Guest',
    last_name: 'User',
    role_name: 'seller',
    role_type: 'seller',
    last_login: new Date(Date.now() - 86400000).toISOString(), // Yesterday
    stats: {
      ordersCreated: 4853,
      ordersConfirmed: 3752,
      ordersDelivered: 2769,
      totalRevenue: 152964.25,
      averageOrderValue: 79.83,
    },
    topConfirmedProducts: [
      { id: 1, name: 'Smartphone X', code: 'SP-X234', confirmed: 356, cancelled: 45 },
      { id: 2, name: 'Laptop Pro', code: 'LP-5562', confirmed: 289, cancelled: 32 },
      { id: 3, name: 'Wireless Headphones', code: 'WH-778', confirmed: 270, cancelled: 38 },
    ],
    topDeliveredProducts: [
      { id: 1, name: 'Smartphone X', code: 'SP-X234', delivered: 315, returned: 12 },
      { id: 2, name: 'Laptop Pro', code: 'LP-5562', delivered: 242, returned: 9 },
      { id: 3, name: 'Wireless Headphones', code: 'WH-778', delivered: 248, returned: 14 },
    ],
    outOfStockProducts: [
      { id: 4, name: 'Gaming Mouse', code: 'GM-553', lastStocked: '2023-06-15' },
      { id: 5, name: 'Bluetooth Speaker', code: 'BS-332', lastStocked: '2023-06-22' },
      { id: 6, name: 'USB-C Cable', code: 'UC-104', lastStocked: '2023-06-20' },
    ],
    topStates: [
      { id: 1, name: 'California', delivered: 548, avgDeliveryTime: '3.2 days' },
      { id: 2, name: 'New York', delivered: 423, avgDeliveryTime: '2.8 days' },
      { id: 3, name: 'Texas', delivered: 387, avgDeliveryTime: '3.5 days' },
    ]
  };

  // Use the original data directly as needed

  const stats = dashboardData?.stats ?? {};

  const coerceNumber = (value, fallback = 0) => {
    const numericValue = Number(value);
    return Number.isFinite(numericValue) ? numericValue : fallback;
  };

  const normaliseRatio = (value, fallback = 0) => {
    const numericValue = coerceNumber(value, fallback);
    if (numericValue <= 0) {
      return 0;
    }
    return numericValue > 1 ? numericValue / 100 : numericValue;
  };

  const ordersCreated = coerceNumber(
    stats.ordersCreated ??
    stats.orders_created ??
    stats.createdOrders ??
    stats.created ??
    stats.totalOrdersCreated,
    0
  );

  const ordersConfirmed = coerceNumber(
    stats.ordersConfirmed ??
    stats.orders_confirmed ??
    stats.confirmedOrders ??
    stats.confirmed ??
    stats.totalOrdersConfirmed,
    0
  );

  const ordersDelivered = coerceNumber(
    stats.ordersDelivered ??
    stats.orders_delivered ??
    stats.deliveredOrders ??
    stats.delivered ??
    stats.totalOrdersDelivered,
    0
  );

  // Calculate rates for KPI cards
  const confirmationRate = Math.round(
    ordersCreated > 0 ? (ordersConfirmed / ordersCreated) * 100 : 0
  );
  
  const deliveryRate = Math.round(
    ordersConfirmed > 0 ? (ordersDelivered / ordersConfirmed) * 100 : 0
  );

  // Format number with commas
  const formatNumber = (num) => {
    if (num === null || num === undefined) return '0';
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  };
  
  // Helper function to properly format a name (capitalize first letter, lowercase rest)
  const formatName = (name) => {
    if (!name) return '';
    return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
  };
  
  // Get user's full name from available sources with proper formatting
  const getUserDisplayName = () => {
    
    // Try all possible locations where the name might be stored
    
    // 1. Check direct data properties (from the /api/profile endpoint)
    if (data?.first_name && data?.last_name) {
      return `${formatName(data.first_name)} ${formatName(data.last_name)}`;
    } else if (data?.first_name) {
      return formatName(data.first_name);
    } else if (data?.last_name) {
      return formatName(data.last_name);
    }
    
    // 2. Check if data is nested in a profile object (from some endpoints)
    if (data?.profile?.first_name && data?.profile?.last_name) {
      return `${formatName(data.profile.first_name)} ${formatName(data.profile.last_name)}`;
    } else if (data?.profile?.first_name) {
      return formatName(data.profile.first_name);
    } else if (data?.profile?.last_name) {
      return formatName(data.profile.last_name);
    }
    
    // 3. Fallback to userDetails or userData
    if (userDetails?.displayName) {
      return userDetails.displayName;
    }
    
    if (userData?.name) {
      return userData.name;
    }
    
    if (userData?.username) {
      return userData.username;
    }
    
    // 4. Last resort - display a generic name with identifier if available
    if (userData?.id || data?.id) {
      return `User ${userData?.id || data?.id}`;
    }
    
    // 5. Ultimate fallback
    return 'User';
  };
  
  // Format role name for display
  const getFormattedRoleName = () => {
    // Try all possible locations where the role might be stored
    if (data?.role_name) {
      return formatName(data.role_name);
    } else if (data?.role_type) {
      return formatName(data.role_type);
    } else if (data?.profile?.role_name) {
      return formatName(data.profile.role_name);
    } else if (userRole) {
      return formatName(userRole);
    } else {
      return 'User';
    }
  };
  
  // Get user's first initial for avatar display
  const getUserInitial = () => {
    // Try all possible locations for the name, similar to getUserDisplayName
    // 1. Check direct data properties
    if (data?.first_name) {
      return data.first_name.charAt(0).toUpperCase();
    } else if (data?.last_name) {
      return data.last_name.charAt(0).toUpperCase();
    }
    
    // 2. Check if data is nested in a profile object
    if (data?.profile?.first_name) {
      return data.profile.first_name.charAt(0).toUpperCase();
    } else if (data?.profile?.last_name) {
      return data.profile.last_name.charAt(0).toUpperCase();
    }
    
    // 3. Try userDetails or userData
    if (userDetails?.displayName) {
      return userDetails.displayName.charAt(0).toUpperCase();
    }
    
    if (userData?.name) {
      return userData.name.charAt(0).toUpperCase();
    }
    
    if (userData?.username) {
      return userData.username.charAt(0).toUpperCase();
    }
    
    // 4. Use first letter of role as fallback
    const role = getFormattedRoleName();
    if (role && role !== 'User') {
      return role.charAt(0).toUpperCase();
    }
    
    // 5. Ultimate fallback
    return 'U';
  };  // Growth for previous period (mock data)
  const createdGrowth = 0.12; // 12% growth from previous period

  // Handle logout
  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Toggle sidebar
  const toggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };

  // Toggle profile dropdown
  const toggleProfileDropdown = () => {
    setProfileDropdownOpen(!profileDropdownOpen);
    // Close shops submenu when toggling profile dropdown
    if (!profileDropdownOpen) {
      setShopsSubmenuOpen(false);
    }
  };

  // Toggle shops submenu
  const toggleShopsSubmenu = (e) => {
    e.stopPropagation(); // Prevent toggling profile dropdown
    setShopsSubmenuOpen(!shopsSubmenuOpen);
  };

  // Handle shop selection
  const handleShopChange = (shopId) => {
    setSelectedShop(shopId);
    const newCurrentShopId = shopId === 'all' ? null : shopId;
    setCurrentShopId(newCurrentShopId);
    
    // Save to localStorage for persistence
    localStorage.setItem('selectedShop', shopId);
    if (newCurrentShopId) {
      localStorage.setItem('currentShopId', newCurrentShopId);
      // Also save the shop data for printing invoices
      const shop = userShops.find(s => s.id === shopId);
      if (shop) {
        localStorage.setItem('currentShopData', JSON.stringify(shop));
      }
    } else {
      localStorage.removeItem('currentShopId');
      localStorage.removeItem('currentShopData');
    }
    
    console.log(`Shop changed to ${shopId}`);
    
    // Products will automatically refetch due to useEffect dependency on currentShopId and selectedShop
    
    // Close submenu and dropdown after selection
    setShopsSubmenuOpen(false);
    setProfileDropdownOpen(false);
  };

  // Fetch Shopify connections
  const fetchShopifyConnections = async () => {
    setLoadingConnections(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/shopify/connections/all', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        // Keep all connections (active and disconnected)
        setShopifyConnections(data.connections || []);
      } else {
        console.error('Failed to fetch Shopify connections');
      }
    } catch (error) {
      console.error('Error fetching Shopify connections:', error);
    } finally {
      setLoadingConnections(false);
    }
  };
  
  // Automatic sync function (silent, no alerts)
  // Wrapped in useCallback to ensure it always has the latest state values
  const performAutoSync = useCallback(async (shopId) => {
    // Skip if already syncing
    if (syncingShops[shopId]) {
      console.log(`⏭️ Skipping auto-sync for shop ${shopId} - already syncing`);
      return;
    }

    try {
      const token = localStorage.getItem('token');
      
      console.log(`🔄 Starting auto-sync for shop ${shopId}...`);
      setSyncingShops(prev => ({ ...prev, [shopId]: true }));
      
      // Start the sync
      const response = await fetch(`http://localhost:5000/api/shopify/sync/products/${shopId}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to start sync');
      }

      const data = await response.json();
      const logId = data.log_id;

      // Poll for sync status (shorter polling for auto-sync)
      let attempts = 0;
      const maxAttempts = 30; // 30 seconds max wait
      let syncComplete = false;

      while (attempts < maxAttempts && !syncComplete) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        const statusResponse = await fetch(`http://localhost:5000/api/shopify/sync/status/${logId}`, {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        });

        if (statusResponse.ok) {
          const statusData = await statusResponse.json();
          const syncLog = statusData.sync;

          if (syncLog.status === 'completed') {
            const synced = syncLog.items_succeeded || 0;
            console.log(`✅ Auto-sync completed for shop ${shopId}: ${synced} products synced`);
            syncComplete = true;
            
            // Sync inventory after products sync
            console.log(`📦 Starting inventory sync for shop ${shopId}...`);
            try {
              const inventoryResponse = await fetch(`http://localhost:5000/api/inventory/sync-shopify/${shopId}`, {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${token}`,
                },
              });

              if (inventoryResponse.ok) {
                const inventoryData = await inventoryResponse.json();
                console.log(`✅ Inventory sync completed: ${inventoryData.synced || 0} items synced`);
              } else {
                console.error(`⚠️ Inventory sync failed for shop ${shopId}`);
              }
            } catch (invError) {
              console.error(`❌ Error syncing inventory for shop ${shopId}:`, invError);
            }
            
            await fetchShopifyConnections();
            
            // Get CURRENT activeMenuItem from ref (not stale closure value)
            const currentMenuItem = activeMenuItemRef.current;
            console.log(`🔄 Auto-refresh: current activeMenuItem = "${currentMenuItem}"`);
            
            // Trigger products refresh - let useEffect handle loading state
            setRefreshTrigger(prev => {
              const newTrigger = prev + 1;
              console.log(`✅ Products refresh triggered: ${prev} -> ${newTrigger}`);
              return newTrigger;
            });
            
            break;
          } else if (syncLog.status === 'failed') {
            throw new Error(syncLog.error_details || 'Sync failed');
          }
        }

        attempts++;
      }

      if (!syncComplete) {
        console.log(`⏳ Auto-sync for shop ${shopId} is taking longer, continuing in background...`);
      }

    } catch (error) {
      console.error(`❌ Auto-sync failed for shop ${shopId}:`, error.message);
    } finally {
      setSyncingShops(prev => {
        const newState = { ...prev };
        delete newState[shopId];
        return newState;
      });
    }
  }, [syncingShops, fetchShopifyConnections]); // activeMenuItem removed - using ref instead to avoid stale closure

  // Manual sync function (with user feedback and SKU conflict detection)
  const handleManualSync = async (shopId) => {
    // Prevent multiple simultaneous syncs
    if (syncingShops[shopId]) {
      alert('⏳ Sync already in progress for this store');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      
      // Step 1: Detect SKU conflicts first
      console.log(`🔍 Detecting SKU conflicts for shop ${shopId}...`);
      const conflictResponse = await fetch(`http://localhost:5000/api/shopify/detect-conflicts/${shopId}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!conflictResponse.ok) {
        throw new Error('Failed to detect conflicts');
      }

      const conflictData = await conflictResponse.json();

      // Step 2: If conflicts found, show modal for user to resolve
      if (conflictData.hasConflicts && conflictData.conflicts.length > 0) {
        console.log(`⚠️ Found ${conflictData.conflicts.length} SKU conflicts`);
        setSkuConflicts(conflictData.conflicts);
        setPendingSyncShopId(shopId);
        setConflictResolutions({}); // Reset resolutions
        setShowConflictModal(true);
        return; // Wait for user to resolve conflicts
      }

      // Step 3: No conflicts, proceed with normal sync
      console.log(`✅ No SKU conflicts detected, proceeding with sync...`);
      await performSync(shopId, {});

    } catch (error) {
      console.error('Error during manual sync:', error);
      alert(`❌ Failed to start sync: ${error.message}`);
    }
  };

  // Perform the actual sync (called after conflict resolution or if no conflicts)
  const performSync = async (shopId, skuConflictResolutions) => {
    try {
      const token = localStorage.getItem('token');
      
      // Set syncing state for this shop
      setSyncingShops(prev => ({ ...prev, [shopId]: true }));
      
      // Start the sync with conflict resolutions
      const response = await fetch(`http://localhost:5000/api/shopify/sync/products/${shopId}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ skuConflictResolutions }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to start sync');
      }

      const data = await response.json();
      const logId = data.log_id;

      // Poll for sync status
      let attempts = 0;
      const maxAttempts = 60; // 60 seconds max wait
      let syncComplete = false;

      while (attempts < maxAttempts && !syncComplete) {
        await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second
        
        const statusResponse = await fetch(`http://localhost:5000/api/shopify/sync/status/${logId}`, {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        });

        if (statusResponse.ok) {
          const statusData = await statusResponse.json();
          const syncLog = statusData.sync;

          if (syncLog.status === 'completed') {
            const synced = syncLog.items_succeeded || 0;
            const failed = syncLog.items_failed || 0;
            
            // Sync inventory after products sync
            console.log(`📦 Starting inventory sync for shop ${shopId}...`);
            let inventorySynced = 0;
            try {
              const inventoryResponse = await fetch(`http://localhost:5000/api/inventory/sync-shopify/${shopId}`, {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${token}`,
                },
              });

              if (inventoryResponse.ok) {
                const inventoryData = await inventoryResponse.json();
                inventorySynced = inventoryData.synced || 0;
                console.log(`✅ Inventory sync completed: ${inventorySynced} items synced`);
              } else {
                console.error(`⚠️ Inventory sync failed for shop ${shopId}`);
              }
            } catch (invError) {
              console.error(`❌ Error syncing inventory for shop ${shopId}:`, invError);
            }
            
            let successMsg = `✅ Sync completed! ${synced} product${synced !== 1 ? 's' : ''} synced successfully`;
            if (inventorySynced > 0) {
              successMsg += `, ${inventorySynced} inventory item${inventorySynced !== 1 ? 's' : ''} updated`;
            }
            if (failed > 0) {
              successMsg += ` (${failed} failed)`;
            }
            
            alert(successMsg);
            
            syncComplete = true;
            // Refresh connections to show updated sync time
            await fetchShopifyConnections();
            break;
          } else if (syncLog.status === 'failed') {
            throw new Error(syncLog.error_details || 'Sync failed');
          }
        }

        attempts++;
      }

      if (!syncComplete) {
        alert('⚠️ Sync is taking longer than expected. It\'s still running in the background.');
        // Still refresh to show it's syncing
        await fetchShopifyConnections();
      }

    } catch (error) {
      console.error('Error syncing products:', error);
      alert(`❌ Failed to sync products: ${error.message}`);
    } finally {
      // Clear syncing state for this shop
      setSyncingShops(prev => {
        const newState = { ...prev };
        delete newState[shopId];
        return newState;
      });
    }
  };
  
  const handleTestWebhook = async (shopId) => {
    try {
      const token = localStorage.getItem('token');
      
      console.log('🧪 Testing webhook for shop_id:', shopId);
      
      const response = await fetch('http://localhost:5000/api/shopify/test-webhook', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ shop_id: shopId }),
      });

      const data = await response.json();
      console.log('📊 Response:', data);

      if (response.ok) {
        alert(`✅ Test product created!\n\nProduct: ${data.product.name}\nPrice: $${data.product.price}\nID: ${data.product.id}\n\nGo to Products page to see it!`);
        
        // Refresh connections to update last sync time
        try {
          await fetchShopifyConnections();
        } catch (refreshError) {
          console.log('Could not refresh connections:', refreshError);
        }
      } else {
        alert(`❌ Failed to create test product:\n\n${data.error}\n\n${data.details || ''}`);
      }
    } catch (error) {
      console.error('❌ Error testing webhook:', error);
      alert(`❌ Error: ${error.message}`);
    }
  };
  
  const handleEditConnection = (connection) => {
    const storeName = connection?.shop_data?.name || connection?.store_url || 'this store';
    
    const confirmed = window.confirm(
      `Edit connection for "${storeName}"?\n\n` +
      `You can update the access token to refresh the connection.\n\n` +
      `Current Store URL: ${connection.store_url}\n` +
      `Current Status: ${connection.sync_status}\n\n` +
      `Click OK to enter a new access token.`
    );
    
    if (!confirmed) return;
    
    const newToken = prompt(
      `Enter new Admin API Access Token for "${storeName}":\n\n` +
      `Leave empty to cancel.\n` +
      `The token should start with "shpat_..."`
    );
    
    if (!newToken || !newToken.trim()) {
      return;
    }
    
    // Use the reconnect function with the new token
    handleReconnect(connection.id, storeName, newToken.trim());
  };
  
  const handleDisconnect = async (shopId) => {
    const connection = shopifyConnections.find(c => c.shop_id === shopId);
    const storeName = connection?.shop_data?.name || connection?.store_url || 'this store';
    
    const confirmed = window.confirm(
      `Are you sure you want to disconnect "${storeName}"?\n\n` +
      `This will:\n` +
      `• Remove webhooks from Shopify\n` +
      `• Stop automatic syncing\n` +
      `• Keep your shop, products, and all data\n` +
      `• Save your credentials for easy reconnection\n\n` +
      `You can reconnect anytime using the same credentials.`
    );
    
    if (!confirmed) return;
    
    try {
      const token = localStorage.getItem('token');
      
      const response = await fetch(`http://localhost:5000/api/shopify/disconnect/${shopId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        alert(`✅ Successfully disconnected "${storeName}"`);
        // Refresh the connections list
        await fetchShopifyConnections();
      } else {
        const errorData = await response.json();
        alert(`❌ Failed to disconnect: ${errorData.error || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Error disconnecting store:', error);
      alert(`❌ Failed to disconnect store: ${error.message}`);
    }
  };

  const handleDeleteConnection = async (shopId) => {
    const connection = shopifyConnections.find(c => c.shop_id === shopId);
    const storeName = connection?.shop_data?.name || connection?.store_url || 'this store';
    
    const confirmed = window.confirm(
      `Are you sure you want to PERMANENTLY DELETE "${storeName}"?\n\n` +
      `⚠️ WARNING: This action cannot be undone!\n\n` +
      `This will:\n` +
      `• Delete the Shopify connection record\n` +
      `• Remove all saved credentials\n` +
      `• Keep your shop and products (won't delete your data)\n\n` +
      `If you want to temporarily stop syncing but keep your credentials, use "Disconnect" instead.`
    );
    
    if (!confirmed) return;
    
    try {
      const token = localStorage.getItem('token');
      
      // First disconnect if still active
      if (connection?.sync_status === 'active') {
        await fetch(`http://localhost:5000/api/shopify/disconnect/${shopId}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` },
        });
      }
      
      // Then delete the connection record
      const response = await fetch(`http://localhost:5000/api/shopify/connections/${connection.id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        alert(`✅ Successfully deleted "${storeName}" connection`);
        // Refresh the connections list
        await fetchShopifyConnections();
      } else {
        const errorData = await response.json();
        alert(`❌ Failed to delete connection: ${errorData.error || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Error deleting connection:', error);
      alert(`❌ Failed to delete connection: ${error.message}`);
    }
  };

  const handleReconnect = async (connectionId, storeName, providedToken = null) => {
    let accessToken;
    
    // If token was provided (from Edit button), use it directly
    if (providedToken !== null) {
      accessToken = providedToken;
    } else {
      // Otherwise, prompt the user
      accessToken = prompt(
        `Reconnecting "${storeName}"\n\n` +
        `Enter Access Token (leave empty to use saved token):`
      );

      // User cancelled
      if (accessToken === null) return;
    }

    try {
      const token = localStorage.getItem('token');
      
      const body = {};
      // Only include access_token if user entered something
      if (accessToken && accessToken.trim()) {
        body.access_token = accessToken.trim();
      }
      
      const response = await fetch(`http://localhost:5000/api/shopify/reconnect/${connectionId}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      if (response.ok) {
        const data = await response.json();
        alert(`✅ ${data.message}\n\nWebhooks registered: ${data.connection.webhooks_registered}`);
        // Refresh the connections list
        await fetchShopifyConnections();
      } else {
        const errorData = await response.json();
        console.error('Reconnect error response:', errorData);
        alert(`❌ Failed to reconnect: ${errorData.error || 'Unknown error'}\n\n${errorData.details || ''}`);
      }
    } catch (error) {
      console.error('Error reconnecting store:', error);
      alert(`❌ Failed to reconnect store: ${error.message}`);
    }
  };
  
  // Toggle sidebar submenu functions
  const toggleProductsSubmenu = (e) => {
    e.stopPropagation();
    
    // If not already open, navigate to first item
    if (!productsSubmenuOpen) {
      handleMenuNavigation('products');
      setOrdersSubmenuOpen(false);
      setStatisticsSubmenuOpen(false);
      setShopSubmenuOpen(false);
    }
    
    setProductsSubmenuOpen(!productsSubmenuOpen);
  };
  
  const toggleOrdersSubmenu = (e) => {
    e.stopPropagation();
    
    // If not already open, navigate to first item
    if (!ordersSubmenuOpen) {
      handleMenuNavigation('orders');
      setProductsSubmenuOpen(false);
      setStatisticsSubmenuOpen(false);
      setShopSubmenuOpen(false);
    }
    
    setOrdersSubmenuOpen(!ordersSubmenuOpen);
  };
  
  const toggleStatisticsSubmenu = (e) => {
    e.stopPropagation();
    
    // If not already open, navigate to first item
    if (!statisticsSubmenuOpen) {
      handleMenuNavigation('statistics/products');
      setProductsSubmenuOpen(false);
      setOrdersSubmenuOpen(false);
      setShopSubmenuOpen(false);
      setAppsSubmenuOpen(false);
    }
    
    setStatisticsSubmenuOpen(!statisticsSubmenuOpen);
  };
  
  const toggleShopSubmenu = (e) => {
    e.stopPropagation();
    
    // If not already open, navigate to first item
    if (!shopSubmenuOpen) {
      handleMenuNavigation('shop');
      setProductsSubmenuOpen(false);
      setOrdersSubmenuOpen(false);
      setStatisticsSubmenuOpen(false);
      setAppsSubmenuOpen(false);
    }
    
    setShopSubmenuOpen(!shopSubmenuOpen);
  };
  
  const toggleAppsSubmenu = (e) => {
    e.stopPropagation();
    
    // If not already open, navigate to first item
    if (!appsSubmenuOpen) {
      handleMenuNavigation('apps');
      setProductsSubmenuOpen(false);
      setOrdersSubmenuOpen(false);
      setStatisticsSubmenuOpen(false);
      setShopSubmenuOpen(false);
    }
    
    setAppsSubmenuOpen(!appsSubmenuOpen);
  };
  
  // Toggle date picker modal
  const toggleDatePicker = () => {
    setShowDatePicker(!showDatePicker);
  };
  
  // Handle sidebar menu navigation
  const handleMenuNavigation = (route) => {
    console.log(`Navigating to: ${route}`);
    
    // Set active menu item
    setActiveMenuItem(route);
    
    // Implement actual navigation logic
    // Navigate to /dashboard/{route}
    navigate(`/dashboard/${route}`);
    
    // Map routes to tab names
    // In this app, we have only 'overview' and 'performance' tabs
    // For now, we'll map most routes to 'overview' as a default
    // We can extend this mapping as needed
    if (route === 'overview') {
      setActiveTab('overview');
    } else if (route === 'performance') {
      setActiveTab('performance');
    } else {
      // Default to overview tab for other routes
      setActiveTab('overview');
    }
  };

  // Fetch Shopify connections when Apps page is active
  useEffect(() => {
    if (activeMenuItem === 'apps') {
      fetchShopifyConnections();
    }
  }, [activeMenuItem]);
  
  // Fetch product categories
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await fetch('http://localhost:5000/api/products/categories', {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        
        if (!response.ok) {
          console.warn('Categories endpoint not available, category selection will be optional');
          return;
        }
        
        const data = await response.json();
        if (data.success && data.categories) {
          setProductCategories(data.categories);
        }
      } catch (error) {
        console.warn('Could not load categories:', error.message);
        // Categories are optional, so we just log the warning
      }
    };
    
    fetchCategories();
  }, []);
  
  // Load shop data when entering settings page with a specific shop selected
  useEffect(() => {
    const loadShopDataForSettings = () => {
      if (activeMenuItem === 'shop/settings' && selectedShop !== 'all' && userShops.length > 0) {
        const shop = userShops.find(s => s.id === selectedShop);
        if (shop) {
          console.log('Loading shop data for settings:', shop);
          setShopFormData({
            name: shop.name ?? '',
            description: shop.description ?? '',
            phone: shop.phone ?? '',
            country: shop.country ?? '1', // Default to Algeria (id=1)
            state: shop.state ?? '',
            city: shop.city ?? '',
            street_address: shop.street_address ?? '',
            logo: null,
            facebook: shop.facebook ?? '',
            instagram: shop.instagram ?? '',
            linkedin: shop.linkedin ?? '',
            tiktok: shop.tiktok ?? '',
            twitter: shop.twitter ?? '',
            viber: shop.viber ?? '',
            whatsapp: shop.whatsapp ?? '',
            youtube: shop.youtube ?? '',
            commercial_register_id: shop.commercial_register ?? '',
            registration_article: shop.registration_article ?? '',
            tax_id: shop.tax_id ?? '',
            statistical_id: shop.statistical_id ?? ''
          });
          if (shop.logo_url) {
            setShopLogoPreview(`http://localhost:5000${shop.logo_url}`);
          } else {
            setShopLogoPreview(null);
          }
        }
      }
    };
    
    loadShopDataForSettings();
  }, [activeMenuItem, selectedShop, userShops]);
  
  // Fetch products list
  useEffect(() => {
    
    const fetchProducts = async () => {
      // Only fetch products when on the products page
      if (activeMenuItem !== 'products') {
        return;
      }
      
      setIsLoadingProducts(true);
      setProductsError(null);
      
      try {
        const token = localStorage.getItem('token');
        
        // Build URL with shop filter if a specific shop is selected
        let url = 'http://localhost:5000/api/products';
        if (currentShopId && selectedShop !== 'all') {
          url += `?shop_id=${currentShopId}`;
        }
        
        const response = await fetch(url, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        
        if (!response.ok) {
          throw new Error('Failed to fetch products');
        }
        
        const data = await response.json();
        if (data.success && data.products) {
          setProducts(data.products);
          setTotalProducts(data.products.length);
        }
      } catch (error) {
        console.error('Error loading products:', error);
        setProductsError(error.message);
      } finally {
        setIsLoadingProducts(false);
      }
    };
    
    fetchProducts();
  }, [activeMenuItem, currentShopId, selectedShop, refreshTrigger]); // Refetch when navigating to products page or shop changes
  
  // Fetch inventory list
  useEffect(() => {
    const fetchInventory = async () => {
      // Only fetch inventory when on the inbounds page
      if (activeMenuItem !== 'inbounds') {
        return;
      }
      
      console.log(`📊 Fetching inventory - selectedShop: ${selectedShop}, currentShopId: ${currentShopId}`);
      setIsLoadingInventory(true);
      setInventoryError(null);
      
      try {
        const token = localStorage.getItem('token');
        
        // If "All Stores" is selected, fetch inventory for all shops
        let url = 'http://localhost:5000/api/inventory/all';
        if (currentShopId && selectedShop !== 'all') {
          url = `http://localhost:5000/api/inventory/${currentShopId}`;
        }
        
        const response = await fetch(url, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        
        if (!response.ok) {
          throw new Error('Failed to fetch inventory');
        }
        
        const data = await response.json();
        console.log('Inventory response:', data);
        if (data.success && data.inventory) {
          setInventory(data.inventory);
        }
      } catch (error) {
        console.error('Error loading inventory:', error);
        setInventoryError(error.message);
      } finally {
        setIsLoadingInventory(false);
      }
    };
    
    fetchInventory();
  }, [activeMenuItem, currentShopId, selectedShop]);

  // WebSocket real-time inventory updates
  useEffect(() => {
    // Connect WebSocket when on products or inbounds page
    const needsWebSocket = (activeMenuItem === 'inbounds' || activeMenuItem === 'products');
    
    if (!needsWebSocket) {
      // Clean up WebSocket if leaving products/inbounds pages
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      return;
    }

    // Don't connect if no shops are loaded yet
    if (userShops.length === 0) {
      return;
    }

    // Get auth token and construct WebSocket URL with token
    const token = localStorage.getItem('token');
    if (!token) {
      console.error('❌ No auth token found, cannot connect WebSocket');
      return;
    }

    // Reuse existing connection if already open
    if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const wsUrl = `ws://localhost:5000/ws?token=${token}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;
    
    ws.onopen = () => {
      
      // Subscribe to inventory channels based on shop selection
      if (selectedShop === 'all') {
        userShops.forEach(shop => {
          ws.send(JSON.stringify({
            type: 'subscribe',
            channel: `inventory:${shop.id}`
          }));
        });
      } else if (currentShopId) {
        ws.send(JSON.stringify({
          type: 'subscribe',
          channel: `inventory:${currentShopId}`
        }));
      }
    };
    
    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        
        if (message.type === 'inventory_updated' || message.type === 'inventory_created') {
          const { productId, shopId, quantity } = message.data;
          
          // Update inventory in real-time
          setInventory(prevInventory => {
            const updated = prevInventory.map(item => {
              // The inventory query returns p.id as the product ID directly
              if (item.id === productId && item.shop_id === shopId) {
                return { ...item, quantity };
              }
              return item;
            });
            return updated;
          });
          
          // Also update products list if on products page
          setProducts(prevProducts => {
            const updated = prevProducts.map(product => {
              if (product.id === productId) {
                return { 
                  ...product, 
                  stock: quantity,
                  inventory_quantity: quantity  // Update "Ready" column
                };
              }
              return product;
            });
            return updated;
          });
        }
        
        // Handle product data updates (title, price, status, etc.)
        if (message.type === 'product_updated') {
          const { productId, title, status, shopId } = message.data;
          
          // Update products list in real-time - update the state immediately
          setProducts(prevProducts => {
            const updated = prevProducts.map(product => {
              if (product.id === productId) {
                return { 
                  ...product, 
                  name: title || product.name,
                  status: status || product.status
                };
              }
              return product;
            });
            return updated;
          });
          
          // Refetch full product data to get ALL fields (price, description, etc.)
          // Do this after a short delay to ensure DB is updated
          setTimeout(() => {
            setRefreshTrigger(prev => prev + 1);
          }, 500);
        }
      } catch (error) {
        console.error('Error processing WebSocket message:', error);
      }
    };
    
    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };
    
    ws.onclose = () => {
      console.log('🔌 WebSocket disconnected');
      if (wsRef.current === ws) {
        wsRef.current = null;
      }
    };
    
    // Cleanup: DON'T close WebSocket on every unmount (React Strict Mode remount)
    // Only clear it if navigating away from products/inbounds pages (handled above)
    return () => {
      // Do nothing - connection stays alive until we leave products/inbounds pages
    };
  }, [activeMenuItem, currentShopId, selectedShop, userShops]);
  
  // Load product data when entering edit mode
  useEffect(() => {
    const loadProductForEdit = async () => {
      if (activeMenuItem.startsWith('edit-product/')) {
        const productId = activeMenuItem.split('/')[1];
        
        try {
          const token = localStorage.getItem('token');
          const response = await fetch(`http://localhost:5000/api/products/${productId}`, {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            }
          });
          
          if (response.ok) {
            const data = await response.json();
            console.log('📦 Product data received:', data);
            if (data.success && data.product) {
              const product = data.product;
              console.log('🖼️ Product images:', product.images);
              
              setProductFormData({
                name: product.name || '',
                description: product.description || '',
                category_id: product.category_id || '',
                purchasing_price: product.purchasing_price || '',
                selling_price: product.selling_price || '',
                sku: product.sku || '',
                size: product.size || '',
                weight_grams: product.weight_grams || '',
                creative_link: product.creative_link || '',
                landing_page_link: product.landing_page_link || '',
                status: product.status || 'active',
                images: [],
                variants: []
              });
              
              // Load existing product images into imagePreviews
              if (product.images && product.images.length > 0) {
                console.log('✅ Found', product.images.length, 'images');
                const existingImages = product.images.map((img) => ({
                  url: getSecureImageUrl(img.image_url),
                  name: img.image_url.split('/').pop(),
                  isExisting: true, // Mark as existing image (not newly uploaded)
                  imageId: img.id // Store the database ID
                }));
                console.log('📸 Image previews created:', existingImages);
                setImagePreviews(existingImages);
              } else {
                console.log('❌ No images found for this product');
                setImagePreviews([]);
              }
              
              // Set description in contenteditable
              setTimeout(() => {
                const descEditor = document.getElementById('edit-product-description');
                if (descEditor && product.description) {
                  descEditor.innerHTML = product.description; // Use innerHTML to render HTML properly
                }
              }, 100);
            }
          }
        } catch (error) {
          console.error('Error loading product:', error);
        }
      } else if (activeMenuItem === 'create') {
        // Reset form when entering create mode
        setProductFormData({
          name: '',
          description: '',
          category_id: '',
          purchasing_price: '',
          selling_price: '',
          sku: '',
          size: '',
          weight_grams: '',
          creative_link: '',
          landing_page_link: '',
          status: 'active',
          images: [],
          variants: []
        });
        
        setTimeout(() => {
          const descEditor = document.getElementById('product-description');
          if (descEditor) {
            descEditor.innerText = '';
          }
        }, 100);
      }
    };
    
    loadProductForEdit();
  }, [activeMenuItem]);
  
  // Set up automatic sync with configurable interval for all active shops
  useEffect(() => {
    // Only run auto-sync if enabled
    if (!autoSyncActive) {
      return;
    }
    
    // Calculate interval in milliseconds
    const intervalMs = syncInterval.unit === 'sec' 
      ? syncInterval.value * 1000 
      : syncInterval.value * 60 * 1000;
    
    const syncAllActiveShops = async () => {
      // Double-check auto-sync is still enabled
      if (!autoSyncActive) {
        return;
      }
      
      // Get active shop connections
      const activeShops = shopifyConnections.filter(conn => conn.sync_status === 'active');
      
      if (activeShops.length === 0) {
        console.log('📭 No active shops to sync');
        return;
      }
      
      console.log(`🔄 Auto-syncing ${activeShops.length} active shop(s)...`);
      
      // Sync all active shops
      for (const shop of activeShops) {
        await performAutoSync(shop.shop_id);
        // Add small delay between shops to avoid overwhelming the server
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
      
      // Update last sync time
      setLastAutoSync(new Date());
      console.log('✅ Auto-sync cycle completed');
    };
    
    // Run initial sync after component mounts (wait 30 seconds)
    const initialSyncTimeout = setTimeout(() => {
      console.log('🚀 Running initial auto-sync...');
      syncAllActiveShops();
    }, 30000); // Wait 30 seconds after page load
    
    // Set up recurring sync with configurable interval
    const syncIntervalId = setInterval(() => {
      console.log(`⏰ ${syncInterval.value}${syncInterval.unit} sync timer triggered`);
      syncAllActiveShops();
    }, intervalMs);
    
    // Cleanup function to clear interval when component unmounts
    return () => {
      console.log('🧹 Cleaning up auto-sync interval');
      clearTimeout(initialSyncTimeout);
      clearInterval(syncIntervalId);
    };
  }, [shopifyConnections, autoSyncActive, syncInterval, performAutoSync]); // Re-run when connections, autoSyncActive, syncInterval, or performAutoSync changes
  
  // Handle product form input changes
  const handleProductFormChange = (e) => {
    const { name, value, type } = e.target;
    setProductFormData(prev => ({
      ...prev,
      [name]: type === 'number' ? (value ? parseFloat(value) : '') : value
    }));
  };
  
  // Handle contenteditable description change
  const handleDescriptionChange = (e) => {
    setProductFormData(prev => ({
      ...prev,
      description: e.target.innerHTML // Use innerHTML to preserve formatting
    }));
  };

  // Rich Text Editor formatting functions
  const applyFormat = (command, value = null) => {
    document.execCommand(command, false, value);
    // Keep focus on the editor
    const editor = document.querySelector('.ProseMirror[data-path="description"]');
    if (editor) editor.focus();
  };

  const handleBold = () => applyFormat('bold');
  const handleItalic = () => applyFormat('italic');
  const handleUnderline = () => applyFormat('underline');
  const handleHighlight = () => applyFormat('hiliteColor', '#ffeb3b');
  const handleClearFormat = () => applyFormat('removeFormat');
  
  const handleBlockquote = () => {
    const selection = window.getSelection();
    if (selection.rangeCount > 0) {
      const range = selection.getRangeAt(0);
      const blockquote = document.createElement('blockquote');
      blockquote.style.borderLeft = '4px solid var(--border-color)';
      blockquote.style.paddingLeft = '12px';
      blockquote.style.margin = '8px 0';
      blockquote.style.fontStyle = 'italic';
      blockquote.style.color = 'var(--text-secondary)';
      
      try {
        range.surroundContents(blockquote);
      } catch (e) {
        blockquote.appendChild(range.extractContents());
        range.insertNode(blockquote);
      }
    }
  };

  const handleHorizontalLine = () => {
    const editor = document.querySelector('.ProseMirror[data-path="description"]');
    if (editor) {
      const hr = document.createElement('hr');
      hr.style.border = 'none';
      hr.style.borderTop = '1px solid var(--border-color)';
      hr.style.margin = '12px 0';
      
      const selection = window.getSelection();
      if (selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        range.insertNode(hr);
        range.collapse(false);
      }
      editor.focus();
    }
  };

  const handleBulletList = () => applyFormat('insertUnorderedList');
  const handleOrderedList = () => applyFormat('insertOrderedList');
  
  // Helper function to strip HTML tags from description
  const stripHtmlTags = (html) => {
    if (!html) return '';
    const tmp = document.createElement('DIV');
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || '';
  };

  // Mass edit handlers
  const handleSelectAllInventory = (e) => {
    if (e.target.checked) {
      const allIds = new Set(inventory.map(item => `${item.id}-${item.shop_id}`));
      setSelectedInventoryItems(allIds);
    } else {
      setSelectedInventoryItems(new Set());
    }
  };

  const handleSelectInventoryItem = (itemId, shopId) => {
    const key = `${itemId}-${shopId}`;
    setSelectedInventoryItems(prev => {
      const newSet = new Set(prev);
      if (newSet.has(key)) {
        newSet.delete(key);
      } else {
        newSet.add(key);
      }
      return newSet;
    });
  };

  const handleMassEdit = () => {
    if (selectedInventoryItems.size === 0) {
      alert('Please select items to edit');
      return;
    }
    setIsMassEditing(true);
  };

  const handleApplyMassEdit = async () => {
    if (!massEditValues.quantity && !massEditValues.threshold && !massEditValues.fulfillmentType) {
      alert('Please enter at least one value to update');
      return;
    }

    // Warn user if changing to warehouse
    if (massEditValues.fulfillmentType === 'platform_warehouse') {
      if (!confirm(`⚠️ Changing ${selectedInventoryItems.size} items to Warehouse will reset their inventory quantities to 0 until the platform confirms the stock. Continue?`)) {
        return;
      }
    }

    const token = localStorage.getItem('token');
    let successCount = 0;
    let errorCount = 0;

    for (const key of selectedInventoryItems) {
      // Key format is "PRD-XXXXXX-STR-YYYYYY"
      // Split on '-' then reconstruct product ID (first 2 parts) and shop ID (last 2 parts)
      const parts = key.split('-');
      const productId = `${parts[0]}-${parts[1]}`; // PRD-XXXXXX
      const shopId = `${parts[2]}-${parts[3]}`; // STR-YYYYYY
      
      try {
        // Update inventory (quantity and threshold)
        if (massEditValues.quantity || massEditValues.threshold) {
          const updateData = {};
          if (massEditValues.quantity) updateData.quantity = parseInt(massEditValues.quantity);
          if (massEditValues.threshold) updateData.low_stock_threshold = parseInt(massEditValues.threshold);

          const response = await fetch(`http://localhost:5000/api/inventory/${productId}`, {
            method: 'PUT',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ ...updateData, shopId })
          });

          if (!response.ok) {
            errorCount++;
            continue;
          }
        }

        // Update fulfillment type if specified
        if (massEditValues.fulfillmentType) {
          const response = await fetch(`http://localhost:5000/api/products/${productId}/fulfillment-type`, {
            method: 'PUT',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ fulfillment_type: massEditValues.fulfillmentType })
          });

          if (!response.ok) {
            errorCount++;
            continue;
          }
        }

        successCount++;
      } catch (error) {
        errorCount++;
      }
    }

    alert(`✅ Updated ${successCount} items${errorCount > 0 ? `\n❌ Failed: ${errorCount}` : ''}`);
    
    // Refresh inventory
    setIsMassEditing(false);
    setSelectedInventoryItems(new Set());
    setMassEditValues({ quantity: '', threshold: '', fulfillmentType: '' });
    
    // Trigger inventory refresh
    const url = selectedShop === 'all' 
      ? 'http://localhost:5000/api/inventory/all'
      : `http://localhost:5000/api/inventory/${currentShopId}`;
    
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
    
    const data = await response.json();
    if (data.success) {
      setInventory(data.inventory);
    }
  };
  
  // Inventory management handlers
  const handleInventoryUpdate = async (productId, newQuantity, lowStockThreshold, shopId = null) => {
    try {
      const token = localStorage.getItem('token');
      
      // Use provided shopId or fall back to currentShopId
      const targetShopId = shopId || currentShopId;
      
      if (!targetShopId) {
        alert('Shop ID is required to update inventory');
        return;
      }
      
      const response = await fetch(`http://localhost:5000/api/inventory/${productId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          shopId: targetShopId,
          quantity: newQuantity,
          low_stock_threshold: lowStockThreshold
        })
      });
      
      const data = await response.json();
      
      if (data.success) {
        // Update local inventory state
        setInventory(prev => prev.map(item => 
          item.id === productId 
            ? { ...item, quantity: newQuantity, low_stock_threshold: lowStockThreshold }
            : item
        ));
        
        // Clear editing state
        setEditingInventory(prev => {
          const updated = { ...prev };
          delete updated[productId];
          return updated;
        });
        
        alert('Inventory updated successfully');
      } else {
        throw new Error(data.message);
      }
    } catch (error) {
      console.error('Error updating inventory:', error);
      alert('Failed to update inventory: ' + error.message);
    }
  };
  
  const handleSyncFromShopify = async () => {
    // If all stores selected, sync all shops
    if (selectedShop === 'all') {
      if (!confirm('Sync inventory from Shopify for ALL stores? This will update quantities for all self-managed products across all your stores.')) {
        return;
      }
      
      setSyncingInventory(true);
      
      try {
        const token = localStorage.getItem('token');
        
        // Get all user shops first
        const shopsResponse = await fetch('http://localhost:5000/api/shops', {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        
        if (!shopsResponse.ok) {
          throw new Error('Failed to fetch shops');
        }
        
        const shopsData = await shopsResponse.json();
        const shops = shopsData.shops || [];
        
        let totalSynced = 0;
        let totalProducts = 0;
        const allErrors = [];
        
        // Sync each shop
        for (const shop of shops) {
          try {
            const response = await fetch(`http://localhost:5000/api/inventory/sync-shopify/${shop.id}`, {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
              }
            });
            
            const data = await response.json();
            if (data.success) {
              totalSynced += data.synced || 0;
              totalProducts += data.total || 0;
              if (data.errors && data.errors.length > 0) {
                allErrors.push(`${shop.name}: ${data.errors.join(', ')}`);
              }
            } else {
              // Backend returned error (400, 403, 500, etc.)
              allErrors.push(`${shop.name}: ${data.message || 'Sync failed'}`);
            }
          } catch (error) {
            allErrors.push(`${shop.name}: ${error.message}`);
          }
        }
        
        alert(`✅ Synced ${totalSynced} of ${totalProducts} products across ${shops.length} stores` + 
              (allErrors.length > 0 ? `\n\nErrors:\n${allErrors.join('\n')}` : ''));
        
        // Refresh all inventory
        const inventoryResponse = await fetch('http://localhost:5000/api/inventory/all', {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        
        const inventoryData = await inventoryResponse.json();
        if (inventoryData.success) {
          setInventory(inventoryData.inventory);
        }
      } catch (error) {
        console.error('Error syncing all shops:', error);
        alert('Failed to sync from Shopify: ' + error.message);
      } finally {
        setSyncingInventory(false);
      }
      
      return;
    }
    
    // Single shop sync
    if (!currentShopId) {
      alert('Please select a store to sync inventory');
      return;
    }
    
    if (!confirm('Sync inventory quantities from Shopify? This will update quantities for all self-managed products.')) {
      return;
    }
    
    setSyncingInventory(true);
    
    try {
      const token = localStorage.getItem('token');
      
      const response = await fetch(`http://localhost:5000/api/inventory/sync-shopify/${currentShopId}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      const data = await response.json();
      
      if (data.success) {
        alert(`✅ ${data.message}\n\nSynced: ${data.synced} of ${data.total} products` + 
              (data.errors ? `\n\nErrors:\n${data.errors.join('\n')}` : ''));
        
        // Refresh inventory
        const inventoryResponse = await fetch(`http://localhost:5000/api/inventory/${currentShopId}`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        
        const inventoryData = await inventoryResponse.json();
        if (inventoryData.success) {
          setInventory(inventoryData.inventory);
        }
      } else {
        throw new Error(data.message);
      }
    } catch (error) {
      console.error('Error syncing from Shopify:', error);
      alert('Failed to sync from Shopify: ' + error.message);
    } finally {
      setSyncingInventory(false);
    }
  };
  
  const handleFulfillmentTypeChange = async (productId, newFulfillmentType) => {
    // Warn user if changing to warehouse
    if (newFulfillmentType === 'platform_warehouse') {
      if (!confirm('⚠️ Changing to Warehouse will reset the inventory quantity to 0 until the platform confirms the stock. Continue?')) {
        return;
      }
    }
    
    try {
      const token = localStorage.getItem('token');
      
      const response = await fetch(`http://localhost:5000/api/products/${productId}/fulfillment-type`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          fulfillment_type: newFulfillmentType
        })
      });
      
      const data = await response.json();
      
      if (data.success) {
        // Update local inventory state
        setInventory(prev => prev.map(item => 
          item.id === productId 
            ? { 
                ...item, 
                fulfillment_type: newFulfillmentType,
                // Reset quantity to 0 if changing to platform_warehouse
                quantity: newFulfillmentType === 'platform_warehouse' ? 0 : item.quantity
              }
            : item
        ));
        
        alert(data.message || 'Fulfillment type updated successfully');
      } else {
        throw new Error(data.message);
      }
    } catch (error) {
      console.error('Error updating fulfillment type:', error);
      alert('Failed to update fulfillment type: ' + error.message);
    }
  };
  
  // Handle refresh button - trigger products refetch
  const handleRefresh = async () => {
    try {
      const token = localStorage.getItem('token');
      
      // Trigger the fetchProducts useEffect to run
      setRefreshTrigger(prev => prev + 1);
      console.log('✅ Manual refresh triggered');
      
      // If in edit mode, also reload the current product data (including images)
      if (activeMenuItem.startsWith('edit-product/')) {
        const productId = activeMenuItem.split('/')[1];
        const productResponse = await fetch(`http://localhost:5000/api/products/${productId}`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        
        if (productResponse.ok) {
          const productData = await productResponse.json();
          if (productData.success && productData.product) {
            const product = productData.product;
            console.log('🔄 Refreshed product data:', product);
            
            // Update form data
            setProductFormData({
              name: product.name || '',
              description: product.description || '',
              category_id: product.category_id || '',
              purchasing_price: product.purchasing_price || '',
              selling_price: product.selling_price || '',
              sku: product.sku || '',
              size: product.size || '',
              weight_grams: product.weight_grams || '',
              creative_link: product.creative_link || '',
              landing_page_link: product.landing_page_link || '',
              status: product.status || 'active',
              images: [],
              variants: []
            });
            
            // Reload images
            if (product.images && product.images.length > 0) {
              const existingImages = product.images.map((img) => ({
                url: getSecureImageUrl(img.image_url),
                name: img.image_url.split('/').pop(),
                isExisting: true,
                imageId: img.id
              }));
              setImagePreviews(existingImages);
              console.log('🖼️ Refreshed images:', existingImages.length);
            } else {
              setImagePreviews([]);
            }
            
            // Reload description
            setTimeout(() => {
              const descEditor = document.getElementById('edit-product-description');
              if (descEditor && product.description) {
                descEditor.innerHTML = product.description;
              }
            }, 100);
          }
        }
      }
    } catch (error) {
      console.error('Error refreshing:', error);
    }
  };
  
  // Handle product form submission
  const handleProductSubmit = async (e) => {
    e.preventDefault();
    setIsSubmittingProduct(true);
    setProductSubmitMessage(null);
    
    const isEditMode = activeMenuItem.startsWith('edit-product/');
    const productId = isEditMode ? activeMenuItem.split('/')[1] : null;
    
    try {
      const token = localStorage.getItem('token');
      
      // Step 1: Upload images if any are selected
      let uploadedImagePaths = [];
      if (selectedImages.length > 0) {
        setUploadingImages(true);
        const formData = new FormData();
        selectedImages.forEach(image => {
          formData.append('images', image);
        });
        
        const uploadResponse = await fetch('http://localhost:5000/api/products/upload-images', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`
          },
          body: formData
        });
        
        const uploadData = await uploadResponse.json();
        setUploadingImages(false);
        
        if (!uploadData.success) {
          throw new Error(uploadData.message || 'Failed to upload images');
        }
        
        uploadedImagePaths = uploadData.files.map(file => file.path);
      }
      
      // Step 2: Create/update product with image paths
      const productData = {
        ...productFormData,
        shop_id: currentShopId || productFormData.shop_id, // Use current shop or form shop
        images: uploadedImagePaths
      };
      
      const url = isEditMode 
        ? `http://localhost:5000/api/products/${productId}`
        : 'http://localhost:5000/api/products';
      
      const response = await fetch(url, {
        method: isEditMode ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(productData)
      });
      
      const data = await response.json();
      
      if (data.success) {
        setProductSubmitMessage({ 
          type: 'success', 
          text: isEditMode ? 'Product updated successfully!' : 'Product created successfully!' 
        });
        
        if (!isEditMode) {
          // Reset form only for create mode
          setProductFormData({
            name: '',
            description: '',
            category_id: '',
            shop_id: '',
            purchasing_price: '',
            selling_price: '',
            sku: '',
            size: '',
            weight_grams: '',
            creative_link: '',
            landing_page_link: '',
            status: 'active',
            images: [],
            variants: []
          });
          
          // Clear description contenteditable
          const descEditor = document.getElementById('product-description');
          if (descEditor) {
            descEditor.innerText = '';
          }
          
          // Clear images
          setSelectedImages([]);
          setImagePreviews([]);
        }
        
        // Navigate back to products list after 2 seconds
        setTimeout(() => {
          handleMenuNavigation('products');
        }, 2000);
      } else {
        setProductSubmitMessage({ 
          type: 'error', 
          text: data.message || `Failed to ${isEditMode ? 'update' : 'create'} product` 
        });
      }
    } catch (error) {
      console.error(`Error ${isEditMode ? 'updating' : 'creating'} product:`, error);
      setProductSubmitMessage({ 
        type: 'error', 
        text: 'Server error. Please try again.' 
      });
    } finally {
      setIsSubmittingProduct(false);
    }
  };
  
  // Toggle product actions menu
  const toggleProductMenu = (productId) => {
    setOpenMenuProductId(openMenuProductId === productId ? null : productId);
  };
  
  // Fetch countries on component mount
  useEffect(() => {
    const fetchCountries = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/locations/countries');
        const data = await response.json();
        setCountries(data);
        
        // Auto-select Algeria if it exists
        const algeria = data.find(c => c.code === 'DZA');
        if (algeria) {
          setShopFormData(prev => ({ ...prev, country: algeria.id.toString() }));
          // Fetch states for Algeria
          fetchStates(algeria.id);
        }
      } catch (error) {
        console.error('Error fetching countries:', error);
      }
    };
    
    fetchCountries();
  }, []);
  
  // Fetch states when country changes
  const fetchStates = async (countryId) => {
    if (!countryId) return;
    
    setLoadingLocations(true);
    try {
      const response = await fetch(`http://localhost:5000/api/locations/states/${countryId}`);
      const data = await response.json();
      setStates(data);
      setStateSuggestions(data); // Show all initially
    } catch (error) {
      console.error('Error fetching states:', error);
    } finally {
      setLoadingLocations(false);
    }
  };
  
  // Fetch cities when state changes
  const fetchCities = async (stateId) => {
    if (!stateId) return;
    
    setLoadingLocations(true);
    try {
      const response = await fetch(`http://localhost:5000/api/locations/cities/${stateId}`);
      const data = await response.json();
      setCities(data);
      setCitySuggestions(data); // Show all initially
    } catch (error) {
      console.error('Error fetching cities:', error);
    } finally {
      setLoadingLocations(false);
    }
  };
  
  // Search states as user types (autocomplete)
  const handleStateInputChange = async (value) => {
    setShopFormData(prev => ({ ...prev, state: value, city: '' })); // Reset city when state changes
    setCities([]);
    setCitySuggestions([]);
    
    if (!value || value.length < 2) {
      setStateSuggestions(states); // Show all if input is short
      setShowStateSuggestions(true);
      return;
    }
    
    // Filter locally first
    const filtered = states.filter(s => 
      s.name.toLowerCase().includes(value.toLowerCase())
    );
    
    setStateSuggestions(filtered);
    setShowStateSuggestions(true);
    
    // Also search in database for partial matches
    const countryId = shopFormData.country;
    if (countryId && value.length >= 2) {
      try {
        const response = await fetch(
          `http://localhost:5000/api/locations/search?q=${encodeURIComponent(value)}&type=state&countryId=${countryId}`
        );
        const data = await response.json();
        setStateSuggestions(data);
      } catch (error) {
        console.error('Error searching states:', error);
      }
    }
  };
  
  // Search cities as user types (autocomplete)
  const handleCityInputChange = async (value) => {
    setShopFormData(prev => ({ ...prev, city: value }));
    
    if (!value || value.length < 2) {
      setCitySuggestions(cities); // Show all if input is short
      setShowCitySuggestions(true);
      return;
    }
    
    // Filter locally first
    const filtered = cities.filter(c => 
      c.name.toLowerCase().includes(value.toLowerCase())
    );
    
    setCitySuggestions(filtered);
    setShowCitySuggestions(true);
    
    // Find selected state ID
    const selectedState = states.find(s => s.name === shopFormData.state);
    if (selectedState && value.length >= 2) {
      try {
        const response = await fetch(
          `http://localhost:5000/api/locations/search?q=${encodeURIComponent(value)}&type=city&stateId=${selectedState.id}`
        );
        const data = await response.json();
        setCitySuggestions(data);
      } catch (error) {
        console.error('Error searching cities:', error);
      }
    }
  };
  
  // Select state from suggestions
  const handleStateSelect = (stateName) => {
    setShopFormData(prev => ({ ...prev, state: stateName, city: '' }));
    setShowStateSuggestions(false);
    
    // Fetch cities for this state
    const selectedState = states.find(s => s.name === stateName);
    if (selectedState) {
      fetchCities(selectedState.id);
    }
  };
  
  // Select city from suggestions
  const handleCitySelect = (cityName) => {
    setShopFormData(prev => ({ ...prev, city: cityName }));
    setShowCitySuggestions(false);
  };
  
  // Fetch shops for the current user
  const fetchShops = async () => {
    setIsLoadingShops(true);
    setShopsError(null);
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/shops', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      const result = await response.json();
      
      if (result.success) {
        setUserShops(result.shops);
        
        // Restore saved selection if it exists and is valid
        const savedShop = localStorage.getItem('selectedShop');
        const savedCurrentShop = localStorage.getItem('currentShopId');
        
        if (savedShop && savedShop !== 'null') {
          // Verify the saved shop still exists
          const shopExists = result.shops.some(s => String(s.id) === String(savedShop));
          if (shopExists || savedShop === 'all') {
            // Saved shop is valid, restore it to state
            console.log('Restored saved shop selection:', savedShop);
            setSelectedShop(savedShop);
            if (savedShop !== 'all' && savedCurrentShop) {
              setCurrentShopId(savedCurrentShop);
              // Save shop data for printing
              const shop = result.shops.find(s => s.id === savedCurrentShop);
              if (shop) {
                localStorage.setItem('currentShopData', JSON.stringify(shop));
              }
            }
            return;
          } else {
            // Saved shop doesn't exist anymore, clear it
            console.log('Saved shop no longer exists, clearing:', savedShop);
            localStorage.removeItem('selectedShop');
            localStorage.removeItem('currentShopId');
          }
        }
        
        // Set the first shop as default only if nothing was saved
        if (result.shops.length > 0 && !selectedShop && !savedShop) {
          const firstShopId = result.shops[0].id;
          setCurrentShopId(firstShopId);
          setSelectedShop(firstShopId);
          // Save to localStorage
          localStorage.setItem('selectedShop', firstShopId);
          localStorage.setItem('currentShopId', firstShopId);
          localStorage.setItem('currentShopData', JSON.stringify(result.shops[0]));
          console.log('Set first shop as default:', firstShopId);
        }
      } else {
        setShopsError(result.message || 'Failed to load shops');
      }
    } catch (error) {
      console.error('Error fetching shops:', error);
      setShopsError('Failed to load shops. Please try again.');
    } finally {
      setIsLoadingShops(false);
    }
  };
  
  // Fetch shops on component mount for header dropdown
  useEffect(() => {
    fetchShops();
  }, []);
  
  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (openMenuProductId && !event.target.closest('.product-actions-menu')) {
        setOpenMenuProductId(null);
      }
    };
    
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [openMenuProductId]);
  
  // Handle product deletion
  const handleDeleteProduct = async (productId, productName) => {
    if (!confirm(`Are you sure you want to delete "${productName}"? This action cannot be undone.`)) {
      return;
    }
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/products/${productId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      const data = await response.json();
      
      if (data.success) {
        // Remove product from state
        setProducts(products.filter(p => p.id !== productId));
        setOpenMenuProductId(null);
        
        // Show success message
        alert('Product deleted successfully');
      } else {
        alert(data.message || 'Failed to delete product');
      }
    } catch (error) {
      console.error('Error deleting product:', error);
      alert('Error deleting product. Please try again.');
    }
  };
  
  // Handle product edit
  const handleEditProduct = (productId) => {
    setOpenMenuProductId(null);
    handleMenuNavigation(`edit-product/${productId}`);
  };
  
  // Shop form handlers
  const handleShopFormChange = (field, value) => {
    setShopFormData(prev => ({
      ...prev,
      [field]: value
    }));
    
    // Handle country change - fetch states
    if (field === 'country') {
      setShopFormData(prev => ({ ...prev, state: '', city: '' }));
      setStates([]);
      setCities([]);
      setStateSuggestions([]);
      setCitySuggestions([]);
      fetchStates(value);
    }
  };
  
  const handleShopDescriptionChange = () => {
    const editor = document.querySelector('.ProseMirror[data-path="shop-description"]');
    if (editor) {
      setShopFormData(prev => ({
        ...prev,
        description: editor.innerHTML
      }));
    }
  };
  
  const handleShopLogoSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    // Validate file size (max 1.5MB)
    if (file.size > 1.5 * 1024 * 1024) {
      alert('Logo must be less than 1.5MB');
      return;
    }
    
    // Validate file type
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      alert('Logo must be JPG, PNG, or WebP');
      return;
    }
    
    // Create preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setShopLogoPreview(reader.result);
    };
    reader.readAsDataURL(file);
    
    setShopFormData(prev => ({
      ...prev,
      logo: file
    }));
  };
  
  const removeShopLogo = () => {
    setShopLogoPreview(null);
    setShopFormData(prev => ({
      ...prev,
      logo: null
    }));
  };
  
  const handleShopSubmit = async (e) => {
    e.preventDefault();
    
    // Validation
    if (!shopFormData.name.trim()) {
      setShopSubmitMessage({ type: 'error', text: 'Store name is required' });
      return;
    }
    if (!shopFormData.phone.trim()) {
      setShopSubmitMessage({ type: 'error', text: 'Phone number is required' });
      return;
    }
    if (!shopFormData.street_address.trim()) {
      setShopSubmitMessage({ type: 'error', text: 'Street address is required' });
      return;
    }
    
    setIsSubmittingShop(true);
    setShopSubmitMessage(null);
    
    try {
      const formData = new FormData();
      
      // Add all text fields
      Object.keys(shopFormData).forEach(key => {
        if (key !== 'logo' && shopFormData[key]) {
          formData.append(key, shopFormData[key]);
        }
      });
      
      // Add logo if selected
      if (shopFormData.logo) {
        formData.append('logo', shopFormData.logo);
      }
      
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/shops', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });
      
      const data = await response.json();
      
      if (data.success) {
        setShopSubmitMessage({ type: 'success', text: 'Shop created successfully!' });
        
        // Reset form after 2 seconds
        setTimeout(() => {
          setShopFormData({
            name: '', description: '', phone: '',
            state: '', city: '', street_address: '',
            logo: null,
            facebook: '', instagram: '', linkedin: '', tiktok: '',
            twitter: '', viber: '', whatsapp: '', youtube: '',
            commercial_register_id: '', registration_article: '', tax_id: '', statistical_id: ''
          });
          setShopLogoPreview(null);
          setShopSubmitMessage(null);
        }, 2000);
      } else {
        setShopSubmitMessage({ type: 'error', text: data.message || 'Failed to create shop' });
      }
    } catch (error) {
      console.error('Error creating shop:', error);
      setShopSubmitMessage({ type: 'error', text: 'Error creating shop. Please try again.' });
    } finally {
      setIsSubmittingShop(false);
    }
  };
  
  // Handle shop update
  const handleShopUpdate = async (shopId) => {
    // Validation
    if (!shopFormData.name.trim()) {
      setShopSubmitMessage({ type: 'error', text: 'Store name is required' });
      return;
    }
    if (!shopFormData.phone.trim()) {
      setShopSubmitMessage({ type: 'error', text: 'Phone number is required' });
      return;
    }
    if (!shopFormData.street_address.trim()) {
      setShopSubmitMessage({ type: 'error', text: 'Street address is required' });
      return;
    }
    
    setIsSubmittingShop(true);
    setShopSubmitMessage(null);
    
    try {
      const formData = new FormData();
      
      // Add all text fields
      Object.keys(shopFormData).forEach(key => {
        if (key !== 'logo' && shopFormData[key]) {
          formData.append(key, shopFormData[key]);
        }
      });
      
      // Add logo if selected (new logo)
      if (shopFormData.logo) {
        formData.append('logo', shopFormData.logo);
      }
      
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/shops/${shopId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Shop update failed:', response.status, errorText);
        throw new Error(`Failed to update shop: ${response.status}`);
      }
      
      const data = await response.json();
      
      if (data.success) {
        setShopSubmitMessage({ type: 'success', text: 'Shop updated successfully!' });
        
        // Refresh shops list
        fetchShops();
        
        // Clear message after 3 seconds
        setTimeout(() => {
          setShopSubmitMessage(null);
        }, 3000);
      } else {
        setShopSubmitMessage({ type: 'error', text: data.message || 'Failed to update shop' });
      }
    } catch (error) {
      console.error('Error updating shop:', error);
      setShopSubmitMessage({ type: 'error', text: 'Error updating shop. Please try again.' });
    } finally {
      setIsSubmittingShop(false);
    }
  };
  
  // Handle shop deletion
  const handleShopDelete = async (shopId) => {
    // Get shop name for confirmation
    const shop = userShops.find(s => (s.database_id || s.id) === shopId);
    const shopName = shop ? shop.name : 'this shop';
    
    if (!confirm(`Are you sure you want to delete "${shopName}"? This action cannot be undone and will delete all associated products and data.`)) {
      return;
    }
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/shops/${shopId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      const data = await response.json();
      
      if (response.ok && data.success) {
        setShopSubmitMessage({ type: 'success', text: 'Shop deleted successfully!' });
        
        // Refresh shops list
        await fetchShops();
        
        // Switch back to "all" view
        setSelectedShop('all');
        
        // Clear message after 3 seconds
        setTimeout(() => {
          setShopSubmitMessage(null);
        }, 3000);
      } else {
        setShopSubmitMessage({ type: 'error', text: data.message || 'Failed to delete shop' });
      }
    } catch (error) {
      console.error('Error deleting shop:', error);
      setShopSubmitMessage({ type: 'error', text: 'Error deleting shop. Please try again.' });
    }
  };
  
  // Get cities for selected state (placeholder - you can expand this)
  // Handle product view
  const handleViewProduct = async (productId) => {
    setOpenMenuProductId(null);
    setViewModalOpen(true);
    setLoadingProductDetails(true);
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/products/${productId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      const data = await response.json();
      
      if (data.success) {
        // Fetch product images
        const imagesResponse = await fetch(`http://localhost:5000/api/products/${productId}/images`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        
        const imagesData = await imagesResponse.json();
        
        setSelectedProduct({
          ...data.product,
          images: imagesData.success ? imagesData.images : []
        });
      } else {
        alert('Failed to load product details');
        setViewModalOpen(false);
      }
    } catch (error) {
      console.error('Error fetching product details:', error);
      alert('Error loading product details');
      setViewModalOpen(false);
    } finally {
      setLoadingProductDetails(false);
    }
  };
  
  // Close view modal
  const closeViewModal = () => {
    setViewModalOpen(false);
    setSelectedProduct(null);
    setSelectedMainImage(null);
  };

  // Get secure image URL
  const getSecureImageUrl = (imageUrl) => {
    if (!imageUrl) return null;
    
    // If it's already a full URL (from Shopify), use it directly
    if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
      return imageUrl;
    }
    
    // Otherwise, it's a local filename - route through secure endpoint
    const filename = imageUrl.split('/').pop();
    const token = localStorage.getItem('token');
    return `http://localhost:5000/api/secure-image/products/${filename}?token=${token}`;
  };

  // Handle thumbnail click to change main image
  const handleThumbnailClick = (imageUrl) => {
    setSelectedMainImage(imageUrl);
  };
  
  // Handle select all checkbox
  const handleSelectAll = (e) => {
    const isChecked = e.target.checked;
    setSelectAll(isChecked);
    
    if (isChecked) {
      // Select all products
      setSelectedProducts(products.map(p => p.id));
    } else {
      // Deselect all
      setSelectedProducts([]);
    }
  };
  
  // Handle individual product selection
  const handleProductSelect = (productId, isChecked) => {
    if (isChecked) {
      const newSelected = [...selectedProducts, productId];
      setSelectedProducts(newSelected);
      
      // If all products are now selected, check the select all box
      if (newSelected.length === products.length) {
        setSelectAll(true);
      }
    } else {
      setSelectedProducts(selectedProducts.filter(id => id !== productId));
      setSelectAll(false);
    }
  };
  
  // Handle bulk delete
  const handleBulkDelete = async () => {
    if (selectedProducts.length === 0) {
      alert('Please select products to delete');
      return;
    }
    
    const confirmMessage = `Are you sure you want to delete ${selectedProducts.length} product(s)?`;
    if (!confirm(confirmMessage)) {
      return;
    }
    
    try {
      const token = localStorage.getItem('token');
      const deletePromises = selectedProducts.map(productId =>
        fetch(`http://localhost:5000/api/products/${productId}`, {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }).then(res => res.json())
      );
      
      const results = await Promise.all(deletePromises);
      
      // Check if all deletions were successful
      const successCount = results.filter(r => r.success).length;
      
      if (successCount > 0) {
        // Remove deleted products from state
        setProducts(products.filter(p => !selectedProducts.includes(p.id)));
        setSelectedProducts([]);
        setSelectAll(false);
        
        alert(`Successfully deleted ${successCount} product(s)`);
      }
      
      if (successCount < selectedProducts.length) {
        alert(`Failed to delete ${selectedProducts.length - successCount} product(s)`);
      }
    } catch (error) {
      console.error('Error in bulk delete:', error);
      alert('Error deleting products. Please try again.');
    }
  };
  
  // Update select all state when products change
  useEffect(() => {
    if (products.length > 0 && selectedProducts.length === products.length) {
      setSelectAll(true);
    } else {
      setSelectAll(false);
    }
  }, [products.length, selectedProducts.length]);
  
  // Handle image file selection
  const handleImageSelect = (e) => {
    const files = Array.from(e.target.files);
    
    // Validate file count (max 5)
    if (selectedImages.length + files.length > 5) {
      alert('Maximum 5 images allowed');
      return;
    }
    
    // Validate file types and sizes
    const validFiles = [];
    const validPreviews = [];
    
    for (const file of files) {
      // Check file type
      const validTypes = ['image/png', 'image/gif', 'image/jpeg', 'image/svg+xml', 'image/webp', 'image/avif'];
      if (!validTypes.includes(file.type)) {
        alert(`Invalid file type: ${file.name}. Only PNG, GIF, JPEG, SVG, WebP, and AVIF are allowed.`);
        continue;
      }
      
      // Check file size (1.5MB = 1,572,864 bytes)
      if (file.size > 1572864) {
        alert(`File too large: ${file.name}. Maximum size is 1.5MB.`);
        continue;
      }
      
      validFiles.push(file);
      
      // Create preview
      const reader = new FileReader();
      reader.onload = (event) => {
        validPreviews.push({
          file,
          url: event.target.result,
          name: file.name
        });
        
        if (validPreviews.length === validFiles.length) {
          setSelectedImages(prev => [...prev, ...validFiles]);
          setImagePreviews(prev => [...prev, ...validPreviews]);
        }
      };
      reader.readAsDataURL(file);
    }
  };
  
  // Handle drag and drop
  const handleImageDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    const files = Array.from(e.dataTransfer.files);
    const fileInput = { target: { files } };
    handleImageSelect(fileInput);
  };
  
  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };
  
  // Remove image from selection
  const handleRemoveImage = (index) => {
    setSelectedImages(prev => prev.filter((_, i) => i !== index));
    setImagePreviews(prev => prev.filter((_, i) => i !== index));
  };
  
  // Format date for display
  const formatDate = (date) => {
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    });
  };
  
  // Handle date range selection
  const handleDateRangeChange = (startDate, endDate) => {
    setDateRange({ startDate, endDate });
    setActiveTimeFilter('custom'); // Switch to custom time filter
    setShowDatePicker(false);
    
    console.log(`Date range changed: ${startDate.toISOString()} to ${endDate.toISOString()}`);
    // Here you would fetch data for the custom date range
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      // Close profile dropdown when clicking outside
      if (profileDropdownOpen && !event.target.closest('.user-profile-dropdown')) {
        setProfileDropdownOpen(false);
        setShopsSubmenuOpen(false); // Also close shops submenu
      }
      
      // Close sidebar submenus when clicking outside the sidebar
      if (!event.target.closest('.sidebar')) {
        setProductsSubmenuOpen(false);
        setOrdersSubmenuOpen(false);
        setStatisticsSubmenuOpen(false);
        setShopSubmenuOpen(false);
      }
    };

    document.addEventListener('click', handleClickOutside);

    return () => {
      document.removeEventListener('click', handleClickOutside);
    };
  }, [profileDropdownOpen]);

  // Apply theme on component mount and update document body
  useEffect(() => {
    if (preferences && preferences.theme) {
      // Apply theme to document root element
      document.documentElement.setAttribute('data-theme', preferences.theme);
      // Also apply theme to body element for complete site-wide theme
      document.body.setAttribute('data-theme', preferences.theme);
      // Store in localStorage
      localStorage.setItem('theme', preferences.theme);
    }
  }, [preferences]);

  // Date range picker modal
  const DatePickerModal = () => {
    if (!showDatePicker) return null;
    
    const [tempStartDate, setTempStartDate] = useState(dateRange.startDate);
    const [tempEndDate, setTempEndDate] = useState(dateRange.endDate);
    
    // Convert date to string format for input
    const dateToInputString = (date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };
    
    return (
      <div className="modal-overlay" onClick={() => setShowDatePicker(false)}>
        <div className="date-picker-modal" onClick={e => e.stopPropagation()}>
          <div className="date-picker-header">
            <h3>Select Date Range</h3>
            <button className="close-modal" onClick={() => setShowDatePicker(false)}>
              <i className="fa fa-times"></i>
            </button>
          </div>
          <div className="date-picker-content">
            <div className="date-input-group">
              <label>Start Date</label>
              <input
                type="date"
                value={dateToInputString(tempStartDate)}
                onChange={(e) => setTempStartDate(new Date(e.target.value))}
                max={dateToInputString(tempEndDate)}
              />
            </div>
            <div className="date-input-group">
              <label>End Date</label>
              <input
                type="date"
                value={dateToInputString(tempEndDate)}
                onChange={(e) => setTempEndDate(new Date(e.target.value))}
                min={dateToInputString(tempStartDate)}
                max={dateToInputString(new Date())}
              />
            </div>
            
            <div className="date-range-presets">
              <button onClick={() => {
                const today = new Date();
                const yesterday = new Date(today);
                yesterday.setDate(yesterday.getDate() - 1);
                setTempStartDate(yesterday);
                setTempEndDate(today);
              }}>Yesterday</button>
              <button onClick={() => {
                const today = new Date();
                const lastWeek = new Date(today);
                lastWeek.setDate(lastWeek.getDate() - 7);
                setTempStartDate(lastWeek);
                setTempEndDate(today);
              }}>Last 7 Days</button>
              <button onClick={() => {
                const today = new Date();
                const lastMonth = new Date(today);
                lastMonth.setMonth(lastMonth.getMonth() - 1);
                setTempStartDate(lastMonth);
                setTempEndDate(today);
              }}>Last 30 Days</button>
            </div>
          </div>
          <div className="date-picker-footer">
            <button className="cancel-button" onClick={() => setShowDatePicker(false)}>Cancel</button>
            <button className="apply-button" onClick={() => handleDateRangeChange(tempStartDate, tempEndDate)}>
              Apply
            </button>
          </div>
        </div>
      </div>
    );
  };
  
  // Modal for welcome message
  const WelcomeModal = () => {
    if (!showWelcomeModal) return null;

    // Format last login date and time
    const lastLogin = data?.last_login;
    const isFirstLogin = !lastLogin;

    const formattedDate = isFirstLogin ? null : new Date(lastLogin).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    const formattedTime = isFirstLogin ? null : new Date(lastLogin).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });

    return (
      <div className="welcome-modal-overlay" onClick={() => setShowWelcomeModal(false)}>
        <div className="welcome-modal" onClick={e => e.stopPropagation()}>
          <div className="welcome-modal-content">
            <h2>{isFirstLogin ? 'Welcome' : 'Welcome back'}, {getUserDisplayName()}!</h2>
            
            {isFirstLogin ? (
              <p>This is your first login. Happy to have you with us!</p>
            ) : (
              <p>Your last login was on {formattedDate} at {formattedTime}.</p>
            )}
            
            <button className="welcome-modal-button" onClick={() => {
              localStorage.setItem('hasSeenWelcomeModal', 'true');
              setShowWelcomeModal(false);
            }}>
              Continue
            </button>
          </div>
        </div>
      </div>
    );
  };
  
  return (
    <>
      {/* Welcome modal */}
      <WelcomeModal />
      
      {/* Date Picker Modal */}
      <DatePickerModal />
      
      {/* 1. Dashboard Header - fixed at the top */}
      <header className="main-header">
        <div className="header-left">
          <button 
            onClick={toggleSidebar} 
            className="sidebar-toggle"
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <i className="fa fa-bars"></i>
          </button>
          <div className="brand-logo">
            <i className="fa fa-shopping-bag header-icon"></i>
            <div className="logo">Seller Portal</div>
          </div>
        </div>
        
        <div className="header-right">
          <div className="theme-toggle-wrapper">
            <label className="theme-toggle-switch" title={preferences.theme === 'light' ? "Switch to Dark Mode" : "Switch to Light Mode"}>
              <input 
                type="checkbox" 
                checked={preferences.theme === 'dark'} 
                onChange={() => {
                  const newTheme = preferences.theme === 'light' ? 'dark' : 'light';
                  // Use the UserContext function to update theme
                  setTheme(newTheme);
                  console.log('Theme toggled to:', newTheme);
                }}
              />
              <span className="theme-toggle-slider">
                <i className="fa fa-sun-o theme-toggle-icon sun"></i>
                <i className="fa fa-moon-o theme-toggle-icon moon"></i>
              </span>
            </label>
            <span className="theme-toggle-label">
              {preferences.theme === 'light' ? 'Light' : 'Dark'}
            </span>
          </div>
          
          <div className="user-profile-dropdown">
            <div className="user-avatar-trigger" onClick={toggleProfileDropdown}>
              <div className="user-avatar">
                {getUserInitial()}
              </div>
              <span className="dropdown-chevron">
                <i className={`fa ${profileDropdownOpen ? 'fa-chevron-up' : 'fa-chevron-down'}`}></i>
              </span>
            </div>
            
            {/* Profile dropdown menu */}
            <div className={`profile-dropdown ${profileDropdownOpen ? 'visible' : ''}`}>
              <div className="dropdown-header">
                <p className="dropdown-username">{getUserDisplayName()}</p>
                <p className="dropdown-role">{getFormattedRoleName()}</p>
              </div>
              
              <div className="dropdown-body">
                {/* Shop selection as submenu trigger */}
                <div className="dropdown-item submenu-trigger">
                  <div className="submenu-trigger-content" onClick={toggleShopsSubmenu}>
                    <span className="dropdown-item-icon"><i className="fa fa-shopping-bag"></i></span>
                    <span>Your Shops</span>
                    <span className="current-selection">
                      {selectedShop === 'all' 
                        ? 'All Stores' 
                        : userShops.find(shop => shop.id === selectedShop)?.name || 'Select Shop'}
                    </span>
                    <span className={`submenu-arrow ${shopsSubmenuOpen ? 'open' : ''}`}>
                      <i className={`fa ${shopsSubmenuOpen ? 'fa-chevron-up' : 'fa-chevron-down'}`}></i>
                    </span>
                  </div>
                  
                  {/* Shop submenu */}
                  <div className={`submenu shop-submenu ${shopsSubmenuOpen ? 'visible' : ''}`}>
                    <div className="submenu-header">
                      <h4>Select Shop</h4>
                    </div>
                    <div className="shop-selector">
                      {/* All Shops option */}
                      <div 
                        className={`shop-item ${selectedShop === 'all' ? 'selected' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleShopChange('all');
                        }}
                      >
                        <div className="shop-icon">
                          <i className="fa fa-shopping-bag"></i>
                        </div>
                        <div className="shop-details">
                          <div className="shop-name">All Stores</div>
                        </div>
                        {selectedShop === 'all' && (
                          <span className="shop-selected-check">✓</span>
                        )}
                      </div>
                      
                      {/* User's shops from database */}
                      {userShops.map(shop => (
                        <div 
                          key={shop.id}
                          className={`shop-item ${selectedShop === shop.id ? 'selected' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleShopChange(shop.id);
                          }}
                        >
                          <div className="shop-icon">
                            {shop.logo_url ? (
                              <img 
                                src={`http://localhost:5000${shop.logo_url}`} 
                                alt={shop.name}
                                style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '4px' }}
                              />
                            ) : (
                              <i className="fa fa-shopping-cart"></i>
                            )}
                          </div>
                          <div className="shop-details">
                            <div className="shop-name">{shop.name}</div>
                            <div className="shop-stats">
                              <small>{shop.product_count || 0} products · {shop.active_products || 0} active</small>
                            </div>
                          </div>
                          {selectedShop === shop.id && (
                            <span className="shop-selected-check">✓</span>
                          )}
                        </div>
                      ))}
                      
                      {/* Empty state if no shops */}
                      {userShops.length === 0 && !isLoadingShops && (
                        <div className="shop-item empty-shop-item">
                          <div className="shop-details">
                            <div className="shop-name" style={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                              No shops yet
                            </div>
                            <div className="shop-stats">
                              <small>Create your first shop to get started</small>
                            </div>
                          </div>
                        </div>
                      )}
                      
                      {/* Loading state */}
                      {isLoadingShops && (
                        <div className="shop-item empty-shop-item">
                          <div className="shop-details">
                            <div className="shop-name" style={{ color: 'var(--text-secondary)' }}>
                              Loading shops...
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                
                <div className="dropdown-divider"></div>

                <div className="dropdown-item">
                  <span className="dropdown-item-icon"><i className="fa fa-user"></i></span>
                  <span>My Profile</span>
                </div>
                <div className="dropdown-item">
                  <span className="dropdown-item-icon"><i className="fa fa-cog"></i></span>
                  <span>Settings</span>
                </div>
                <div className="dropdown-item">
                  <span className="dropdown-item-icon"><i className="fa fa-bell"></i></span>
                  <span>Notifications</span>
                </div>
              </div>
              
              <div className="dropdown-footer">
                <button onClick={handleLogout} className="logout-btn">
                  <i className="fa fa-sign-out"></i> Logout
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>
      
      {/* 2. Main Container with Sidebar and Dynamic Content */}
      <div className="main-container">
        {/* Sidebar - fixed on the left */}
        <aside className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
          <div className="sidebar-content sidebar-menu">
            {/* Home - No submenu */}
            <div className={`sidebar-menu-item ${activeMenuItem === 'overview' || activeMenuItem === 'home' ? 'active' : ''}`} onClick={() => handleMenuNavigation('home')}>
              <span className="sidebar-menu-icon">
                <i className="fa fa-home"></i>
              </span>
              <span>Home</span>
            </div>
            
            {/* Products with submenu */}
            <div className={`sidebar-menu-item has-submenu ${productsSubmenuOpen ? 'open' : ''} ${activeMenuItem.startsWith('products') ? 'active' : ''}`} onClick={toggleProductsSubmenu}>
              <div className="sidebar-menu-header">
                <span className="sidebar-menu-icon">
                  <i className="fa fa-cubes"></i>
                </span>
                <span>Products</span>
                <span className={`submenu-arrow ${productsSubmenuOpen ? 'open' : ''}`}>
                  <i className="fa fa-angle-down"></i>
                </span>
              </div>
              
              <div className={`sidebar-submenu ${productsSubmenuOpen ? 'visible' : ''}`}>
                <div className={`sidebar-submenu-item ${activeMenuItem === 'products' ? 'active' : ''}`} onClick={(e) => { e.stopPropagation(); handleMenuNavigation('products'); }}>
                  <i className="fa fa-list submenu-icon"></i>
                  <span>Products</span>
                </div>
                <div className={`sidebar-submenu-item ${activeMenuItem === 'inbounds' ? 'active' : ''}`} onClick={(e) => { e.stopPropagation(); handleMenuNavigation('inbounds'); }}>
                  <i className="fa fa-download submenu-icon"></i>
                  <span>Inbounds</span>
                </div>
                <div className={`sidebar-submenu-item ${activeMenuItem === 'create' ? 'active' : ''}`} onClick={(e) => { e.stopPropagation(); handleMenuNavigation('create'); }}>
                  <i className="fa fa-plus-circle submenu-icon"></i>
                  <span>Create Product</span>
                </div>
              </div>
            </div>
            
            {/* Orders with submenu */}
            <div className={`sidebar-menu-item has-submenu ${ordersSubmenuOpen ? 'open' : ''} ${activeMenuItem.startsWith('orders') ? 'active' : ''}`} onClick={toggleOrdersSubmenu}>
              <div className="sidebar-menu-header">
                <span className="sidebar-menu-icon">
                  <i className="fa fa-shopping-cart"></i>
                </span>
                <span>Orders</span>
                <span className={`submenu-arrow ${ordersSubmenuOpen ? 'open' : ''}`}>
                  <i className="fa fa-angle-down"></i>
                </span>
              </div>
              
              <div className={`sidebar-submenu ${ordersSubmenuOpen ? 'visible' : ''}`}>
                <div className={`sidebar-submenu-item ${activeMenuItem === 'orders' ? 'active' : ''}`} onClick={(e) => { e.stopPropagation(); handleMenuNavigation('orders'); }}>
                  <i className="fa fa-file-text-o submenu-icon"></i>
                  <span>Orders</span>
                </div>
                <div className={`sidebar-submenu-item ${activeMenuItem === 'orders/create' ? 'active' : ''}`} onClick={(e) => { e.stopPropagation(); handleMenuNavigation('orders/create'); }}>
                  <i className="fa fa-plus-square submenu-icon"></i>
                  <span>Create Order</span>
                </div>
                <div className={`sidebar-submenu-item ${activeMenuItem === 'orders/import' ? 'active' : ''}`} onClick={(e) => { e.stopPropagation(); handleMenuNavigation('orders/import'); }}>
                  <i className="fa fa-upload submenu-icon"></i>
                  <span>Import Orders</span>
                </div>
                <div className={`sidebar-submenu-item ${activeMenuItem === 'orders/settings' ? 'active' : ''}`} onClick={(e) => { e.stopPropagation(); handleMenuNavigation('orders/settings'); }}>
                  <i className="fa fa-cog submenu-icon"></i>
                  <span>Settings</span>
                </div>
              </div>
            </div>
            
            {/* Apps - No submenu */}
            <div className={`sidebar-menu-item ${activeMenuItem === 'apps' ? 'active' : ''}`} onClick={() => handleMenuNavigation('apps')}>
              <span className="sidebar-menu-icon">
                <i className="fa fa-th"></i>
              </span>
              <span>Apps</span>
            </div>
            
            {/* Statistics with submenu */}
            <div className={`sidebar-menu-item has-submenu ${statisticsSubmenuOpen ? 'open' : ''} ${activeMenuItem.startsWith('statistics') ? 'active' : ''}`} onClick={toggleStatisticsSubmenu}>
              <div className="sidebar-menu-header">
                <span className="sidebar-menu-icon">
                  <i className="fa fa-bar-chart"></i>
                </span>
                <span>Statistics</span>
                <span className={`submenu-arrow ${statisticsSubmenuOpen ? 'open' : ''}`}>
                  <i className="fa fa-angle-down"></i>
                </span>
              </div>
              
              <div className={`sidebar-submenu ${statisticsSubmenuOpen ? 'visible' : ''}`}>
                <div className={`sidebar-submenu-item ${activeMenuItem === 'statistics/products' ? 'active' : ''}`} onClick={(e) => { e.stopPropagation(); handleMenuNavigation('statistics/products'); }}>
                  <i className="fa fa-line-chart submenu-icon"></i>
                  <span>Products</span>
                </div>
                <div className={`sidebar-submenu-item ${activeMenuItem === 'statistics/states' ? 'active' : ''}`} onClick={(e) => { e.stopPropagation(); handleMenuNavigation('statistics/states'); }}>
                  <i className="fa fa-map-marker submenu-icon"></i>
                  <span>States</span>
                </div>
              </div>
            </div>
            
            {/* Payments - No submenu */}
            <div className={`sidebar-menu-item ${activeMenuItem === 'payments' ? 'active' : ''}`} onClick={() => handleMenuNavigation('payments')}>
              <span className="sidebar-menu-icon">
                <i className="fa fa-credit-card"></i>
              </span>
              <span>Payments</span>
            </div>
            
            {/* Shop with submenu */}
            <div className={`sidebar-menu-item has-submenu ${shopSubmenuOpen ? 'open' : ''} ${activeMenuItem.startsWith('shop') ? 'active' : ''}`} onClick={toggleShopSubmenu}>
              <div className="sidebar-menu-header">
                <span className="sidebar-menu-icon">
                  <i className="fa fa-shopping-basket"></i>
                </span>
                <span>Shop</span>
                <span className={`submenu-arrow ${shopSubmenuOpen ? 'open' : ''}`}>
                  <i className="fa fa-angle-down"></i>
                </span>
              </div>
              
              <div className={`sidebar-submenu ${shopSubmenuOpen ? 'visible' : ''}`}>
                <div className={`sidebar-submenu-item ${activeMenuItem === 'shop' ? 'active' : ''}`} onClick={(e) => { e.stopPropagation(); handleMenuNavigation('shop'); }}>
                  <i className="fa fa-shopping-bag submenu-icon"></i>
                  <span>Shop</span>
                </div>
                <div className={`sidebar-submenu-item ${activeMenuItem === 'shop/settings' ? 'active' : ''}`} onClick={(e) => { e.stopPropagation(); handleMenuNavigation('shop/settings'); }}>
                  <i className="fa fa-sliders submenu-icon"></i>
                  <span>Shop Settings</span>
                </div>
                <div className={`sidebar-submenu-item ${activeMenuItem === 'shop/create' ? 'active' : ''}`} onClick={(e) => { e.stopPropagation(); handleMenuNavigation('shop/create'); }}>
                  <i className="fa fa-plus submenu-icon"></i>
                  <span>Create Shop</span>
                </div>
              </div>
            </div>
          </div>
        </aside>
        
        {/* Dynamic Dashboard Content */}
        <main className={`dashboard-content ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
          {/* Block 1: Navigation Section - Only shown for overview/home */}
          {(activeMenuItem === 'overview' || activeMenuItem === 'home') && (
            <section className="dashboard-section navigation-section">
              {/* Tabs: Overview | Performance */}
              <nav className="tabs-navigation">
                <button 
                  className={`tab ${activeTab === 'overview' ? 'active' : ''}`}
                  onClick={() => setActiveTab('overview')}
                >
                  Overview
                </button>
                <button 
                  className={`tab ${activeTab === 'performance' ? 'active' : ''}`}
                  onClick={() => setActiveTab('performance')}
                >
                  Performance
                </button>
              </nav>
            
            {/* Time Filters */}
            <div className={`time-filter ${activeTab === 'performance' ? 'hide-time-options' : ''}`}>
            <div className="time-options-container">
              <button 
                className={`time-option ${activeTimeFilter === 'today' ? 'active' : ''}`}
                onClick={() => setActiveTimeFilter('today')}
              >
                Today
              </button>
              <button 
                className={`time-option ${activeTimeFilter === 'yesterday' ? 'active' : ''}`}
                onClick={() => setActiveTimeFilter('yesterday')}
              >
                Yesterday
              </button>
              <button 
                className={`time-option ${activeTimeFilter === 'week' ? 'active' : ''}`}
                onClick={() => setActiveTimeFilter('week')}
              >
                Last Week
              </button>
              <button 
                className={`time-option ${activeTimeFilter === 'month' ? 'active' : ''}`}
                onClick={() => setActiveTimeFilter('month')}
              >
                Last Month
              </button>
              <button 
                className={`time-option ${activeTimeFilter === 'all' ? 'active' : ''}`}
                onClick={() => setActiveTimeFilter('all')}
              >
                All Time
              </button>
            </div>
            <button className={`date-range-selector ${showDatePicker ? 'active' : ''}`} onClick={toggleDatePicker}>
              <i className="fa fa-calendar"></i> {activeTimeFilter === 'custom' ? 
                `${formatDate(dateRange.startDate)} - ${formatDate(dateRange.endDate)}` : 
                'Date Range'}
            </button>
          </div>
        </section>
          )}
        
        {/* Content based on active route */}
        {(activeTab === 'overview' && (activeMenuItem === 'overview' || activeMenuItem === 'home')) ? (
          <>
            {/* Block 2: KPI Cards for Overview - Home content */}
            <div className="dashboard-section">
              {/* Blank section - content removed */}
            </div>
            
            {/* Block 3: Analytics Grid */}
            <div className="dashboard-section">
              <div className="analytics-grid">
                <div className="analytics-card">
                  <div className="analytics-header">
                    <div className="analytics-title">Top Confirmed Products</div>
                    <div className="analytics-more">See All ?</div>
                  </div>
                  <div className="analytics-content">
                    {dashboardData.topConfirmedProducts?.map(product => (
                      <div key={product.id} style={{ padding: '10px 0', borderBottom: '1px solid #f0f0f0' }}>
                        <div style={{ fontWeight: 'bold' }}>{product.name}</div>
                        <div style={{ fontSize: '12px', color: '#666' }}>{product.code}</div>
                        <div style={{ marginTop: '5px', display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                          <span>{product.confirmed} Confirmed</span>
                          <span>{product.cancelled} Cancelled</span>
                        </div>
                      </div>
                    )) || <div className="empty-data">No confirmed products data available</div>}
                  </div>
                </div>
                
                <div className="analytics-card">
                  <div className="analytics-header">
                    <div className="analytics-title">Top Delivered Products</div>
                    <div className="analytics-more">See All ?</div>
                  </div>
                  <div className="analytics-content">
                    {dashboardData.topDeliveredProducts?.map(product => (
                      <div key={product.id} style={{ padding: '10px 0', borderBottom: '1px solid #f0f0f0' }}>
                        <div style={{ fontWeight: 'bold' }}>{product.name}</div>
                        <div style={{ fontSize: '12px', color: '#666' }}>{product.code}</div>
                        <div style={{ marginTop: '5px', display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                          <span>{product.delivered} Delivered</span>
                          <span>{product.returned} Returned</span>
                        </div>
                      </div>
                    )) || <div className="empty-data">No delivered products data available</div>}
                  </div>
                </div>
                
                <div className="analytics-card">
                  <div className="analytics-header">
                    <div className="analytics-title">Out Of Stock Products</div>
                    <div className="analytics-more">See All ?</div>
                  </div>
                  <div className="analytics-content">
                    {dashboardData.outOfStockProducts?.map(product => (
                      <div key={product.id} style={{ padding: '10px 0', borderBottom: '1px solid #f0f0f0' }}>
                        <div style={{ fontWeight: 'bold' }}>{product.name}</div>
                        <div style={{ fontSize: '12px', color: '#666' }}>{product.code}</div>
                        <div style={{ marginTop: '5px', fontSize: '12px', color: '#ff4d4f' }}>
                          Out of stock since {new Date(product.lastStocked).toLocaleDateString()}
                        </div>
                      </div>
                    )) || <div className="empty-data">No out of stock products data available</div>}
                  </div>
                </div>
                
                <div className="analytics-card">
                  <div className="analytics-header">
                    <div className="analytics-title">Top Delivered States</div>
                    <div className="analytics-more">See All ?</div>
                  </div>
                  <div className="analytics-content">
                    {dashboardData.topStates?.map(state => (
                      <div key={state.id} style={{ padding: '10px 0', borderBottom: '1px solid #f0f0f0' }}>
                        <div style={{ fontWeight: 'bold' }}>{state.name}</div>
                        <div style={{ marginTop: '5px', display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                          <span>{state.delivered} Delivered</span>
                          <span>Avg: {state.avgDeliveryTime}</span>
                        </div>
                      </div>
                    )) || <div className="empty-data">No delivery state data available</div>}
                  </div>
                </div>
              </div>
            </div>
            
            {/* Block 4: Chart */}
            <div className="dashboard-section">
              <div className="chart-section">
                <div className="chart-header">
                  <div className="chart-title">Daily Created Orders</div>
                  <div className="chart-filters">
                    <div 
                      className={`chart-filter ${activeChartFilter === 'daily' ? 'active' : ''}`}
                      onClick={() => setActiveChartFilter('daily')}
                    >
                      Daily
                    </div>
                    <div 
                      className={`chart-filter ${activeChartFilter === 'weekly' ? 'active' : ''}`}
                      onClick={() => setActiveChartFilter('weekly')}
                    >
                      Weekly
                    </div>
                    <div 
                      className={`chart-filter ${activeChartFilter === 'monthly' ? 'active' : ''}`}
                      onClick={() => setActiveChartFilter('monthly')}
                    >
                      Monthly
                    </div>
                    <div 
                      className={`chart-filter ${activeChartFilter === 'yearly' ? 'active' : ''}`}
                      onClick={() => setActiveChartFilter('yearly')}
                    >
                      Yearly
                    </div>
                  </div>
                </div>
                <div className="chart-container">
                  {/* Chart would be rendered here with a charting library */}
                  <div style={{ 
                    height: '100%', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    backgroundColor: '#f9f9f9',
                    border: '1px dashed var(--border-color)',
                    borderRadius: '8px'
                  }}>
                    <p>Chart visualization would be rendered here</p>
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (activeTab === 'performance' && (activeMenuItem === 'overview' || activeMenuItem === 'home')) ? (
          // Performance tab content - only shown when on overview/home route with performance tab selected
          <div className="dashboard-section">
            <div className="performance-grid">
              <div className="analytics-card">
                <div className="analytics-header">
                  <div className="analytics-title">Performance Metrics</div>
                </div>
                <div className="analytics-content">
                  <p>Performance metrics would be shown here</p>
                </div>
              </div>
              <div className="analytics-card">
                <div className="analytics-header">
                  <div className="analytics-title">Growth Indicators</div>
                </div>
                <div className="analytics-content">
                  <p>Growth indicators would be shown here</p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          // Empty content for when no specific tab/route combination is matched
          <></>
        )}

        {/* Routes for specific pages with dedicated content */}
        
        {/* Inbounds Page - Inventory Management */}
        {activeMenuItem === 'inbounds' && (
          <div className="products-page">
            {/* Container 1: Header with back button and title */}
            <div className="products-header-container">
              <div className="header-left-section">
                <button className="back-button" onClick={() => handleMenuNavigation('products')}>
                  <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
                    <line x1="19" y1="12" x2="5" y2="12"></line>
                    <polyline points="12 19 5 12 12 5"></polyline>
                  </svg>
                </button>
                <h2>Inventory Management</h2>
              </div>
              <div className="products-actions">
                {selectedInventoryItems.size > 0 && (
                  <button 
                    className="add-product-button"
                    onClick={handleMassEdit}
                    style={{ backgroundColor: 'var(--primary-color)', opacity: 1 }}
                  >
                    <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                    </svg>
                    Edit Selected ({selectedInventoryItems.size})
                  </button>
                )}
                <button 
                  className="add-product-button" 
                  onClick={handleSyncFromShopify}
                  disabled={syncingInventory}
                  style={{ opacity: syncingInventory ? 0.6 : 1 }}
                >
                  <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
                    <polyline points="23 4 23 10 17 10"></polyline>
                    <polyline points="1 20 1 14 7 14"></polyline>
                    <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
                  </svg>
                  {syncingInventory ? 'Syncing...' : (selectedShop === 'all' ? 'Sync All Stores' : 'Sync from Shopify')}
                </button>
              </div>
            </div>
            
            {/* Main content area */}
            <div className="products-list-container">
              {isLoadingInventory ? (
                <div className="empty-products">
                  <div className="loading-spinner" style={{ width: '48px', height: '48px', border: '4px solid var(--border-color)', borderTop: '4px solid var(--primary-color)', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
                  <p>Loading inventory...</p>
                </div>
              ) : inventoryError ? (
                <div className="empty-products">
                  <p style={{ color: 'var(--error-color)' }}>Error: {inventoryError}</p>
                </div>
              ) : inventory.length === 0 ? (
                <div className="empty-products">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: '64px', height: '64px', marginBottom: '16px' }}>
                    <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
                    <path d="M16 3v4M8 3v4M2 11h20"></path>
                  </svg>
                  <p>No products found in inventory</p>
                  <p style={{ fontSize: '14px', marginTop: '8px', color: 'var(--text-secondary)' }}>Products will appear here once you add them to this store</p>
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    backgroundColor: 'var(--background-primary)',
                    borderRadius: '8px',
                    overflow: 'hidden'
                  }}>
                    <thead>
                      <tr style={{ backgroundColor: 'var(--table-header-bg)', borderBottom: '2px solid var(--border-color)' }}>
                        <th style={{ padding: '12px', textAlign: 'center', fontWeight: '600', fontSize: '14px', width: '40px' }}>
                          <input 
                            type="checkbox" 
                            checked={selectedInventoryItems.size === inventory.length && inventory.length > 0}
                            onChange={handleSelectAllInventory}
                            style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                          />
                        </th>
                        <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '14px' }}>Product</th>
                        {selectedShop === 'all' && (
                          <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '14px' }}>Store</th>
                        )}
                        <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '14px' }}>SKU</th>
                        <th style={{ padding: '12px', textAlign: 'left', fontWeight: '600', fontSize: '14px' }}>Type</th>
                        <th style={{ padding: '12px', textAlign: 'right', fontWeight: '600', fontSize: '14px' }}>Price</th>
                        <th style={{ padding: '12px', textAlign: 'center', fontWeight: '600', fontSize: '14px' }}>Stock</th>
                        <th style={{ padding: '12px', textAlign: 'center', fontWeight: '600', fontSize: '14px' }}>Low Stock Alert</th>
                        <th style={{ padding: '12px', textAlign: 'center', fontWeight: '600', fontSize: '14px' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inventory.map((item) => {
                        const isEditing = editingInventory[item.id];
                        const isLowStock = item.quantity <= (item.low_stock_threshold || 5);
                        const itemKey = `${item.id}-${item.shop_id}`;
                        
                        return (
                          <tr key={itemKey} style={{ borderBottom: '1px solid var(--border-color)' }}>
                            <td style={{ padding: '12px', textAlign: 'center' }}>
                              <input 
                                type="checkbox" 
                                checked={selectedInventoryItems.has(itemKey)}
                                onChange={() => handleSelectInventoryItem(item.id, item.shop_id)}
                                style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                              />
                            </td>
                            <td style={{ padding: '12px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                {item.image_url && (
                                  <img 
                                    src={`http://localhost:5000${item.image_url}`} 
                                    alt={item.name}
                                    style={{ width: '48px', height: '48px', borderRadius: '6px', objectFit: 'cover' }}
                                    onError={(e) => e.target.style.display = 'none'}
                                  />
                                )}
                                <div>
                                  <div style={{ fontWeight: '500', fontSize: '14px' }}>{item.name}</div>
                                  {item.description && (
                                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px', maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      {stripHtmlTags(item.description)}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                            {selectedShop === 'all' && (
                              <td style={{ padding: '12px' }}>
                                <span style={{
                                  display: 'inline-block',
                                  padding: '4px 10px',
                                  borderRadius: '4px',
                                  fontSize: '13px',
                                  fontWeight: '500',
                                  backgroundColor: 'var(--background-secondary)',
                                  color: 'var(--text-primary)',
                                  border: '1px solid var(--border-color)'
                                }}>
                                  {item.shop_name || 'Unknown Store'}
                                </span>
                              </td>
                            )}
                            <td style={{ padding: '12px', fontSize: '14px', color: 'var(--text-secondary)' }}>
                              {item.sku || '-'}
                            </td>
                            <td style={{ padding: '12px' }}>
                              <select
                                value={item.fulfillment_type || 'self_managed'}
                                onChange={(e) => handleFulfillmentTypeChange(item.id, e.target.value)}
                                style={{
                                  padding: '6px 10px',
                                  borderRadius: '4px',
                                  fontSize: '12px',
                                  fontWeight: '500',
                                  border: '1px solid var(--border-color)',
                                  backgroundColor: item.fulfillment_type === 'self_managed' ? 'var(--info-bg)' : 'var(--warning-bg)',
                                  color: item.fulfillment_type === 'self_managed' ? 'var(--info-text)' : 'var(--warning-text)',
                                  cursor: 'pointer',
                                  outline: 'none',
                                  minWidth: '140px',
                                  transition: 'all 0.2s ease'
                                }}
                                onMouseEnter={(e) => e.target.style.opacity = '0.8'}
                                onMouseLeave={(e) => e.target.style.opacity = '1'}
                              >
                                <option value="self_managed" style={{ backgroundColor: 'var(--background-primary)', color: 'var(--text-primary)' }}>
                                  Self Managed
                                </option>
                                <option value="platform_warehouse" style={{ backgroundColor: 'var(--background-primary)', color: 'var(--text-primary)' }}>
                                  Warehouse
                                </option>
                              </select>
                            </td>
                            <td style={{ padding: '12px', textAlign: 'right', fontSize: '14px', fontWeight: '500' }}>
                              ${parseFloat(item.selling_price || 0).toFixed(2)}
                            </td>
                            <td style={{ padding: '12px', textAlign: 'center' }}>
                              {isEditing ? (
                                <input
                                  type="number"
                                  min="0"
                                  value={isEditing.quantity}
                                  onChange={(e) => setEditingInventory(prev => ({
                                    ...prev,
                                    [item.id]: { ...prev[item.id], quantity: parseInt(e.target.value) || 0 }
                                  }))}
                                  style={{
                                    width: '80px',
                                    padding: '6px',
                                    border: '1px solid var(--border-color)',
                                    borderRadius: '4px',
                                    backgroundColor: 'var(--background-secondary)',
                                    color: 'var(--text-primary)',
                                    textAlign: 'center',
                                    fontSize: '14px'
                                  }}
                                />
                              ) : (
                                <span style={{
                                  fontWeight: '600',
                                  fontSize: '16px',
                                  color: isLowStock ? 'var(--error-color)' : 'var(--text-primary)'
                                }}>
                                  {item.quantity}
                                  {isLowStock && (
                                    <span style={{ marginLeft: '6px', fontSize: '12px' }}>⚠️</span>
                                  )}
                                </span>
                              )}
                            </td>
                            <td style={{ padding: '12px', textAlign: 'center' }}>
                              {isEditing ? (
                                <input
                                  type="number"
                                  min="0"
                                  value={isEditing.low_stock_threshold}
                                  onChange={(e) => setEditingInventory(prev => ({
                                    ...prev,
                                    [item.id]: { ...prev[item.id], low_stock_threshold: parseInt(e.target.value) || 5 }
                                  }))}
                                  style={{
                                    width: '80px',
                                    padding: '6px',
                                    border: '1px solid var(--border-color)',
                                    borderRadius: '4px',
                                    backgroundColor: 'var(--background-secondary)',
                                    color: 'var(--text-primary)',
                                    textAlign: 'center',
                                    fontSize: '14px'
                                  }}
                                />
                              ) : (
                                <span style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
                                  {item.low_stock_threshold || 5}
                                </span>
                              )}
                            </td>
                            <td style={{ padding: '12px', textAlign: 'center' }}>
                              {isEditing ? (
                                <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                                  <button
                                    onClick={() => handleInventoryUpdate(item.id, isEditing.quantity, isEditing.low_stock_threshold, item.shop_id)}
                                    style={{
                                      padding: '6px 12px',
                                      backgroundColor: 'var(--success-background)',
                                      color: 'var(--success-text)',
                                      border: '1px solid var(--success-border)',
                                      borderRadius: '4px',
                                      fontSize: '12px',
                                      fontWeight: '500',
                                      cursor: 'pointer'
                                    }}
                                  >
                                    Save
                                  </button>
                                  <button
                                    onClick={() => setEditingInventory(prev => {
                                      const updated = { ...prev };
                                      delete updated[item.id];
                                      return updated;
                                    })}
                                    style={{
                                      padding: '6px 12px',
                                      backgroundColor: 'var(--error-background)',
                                      color: 'var(--error-text)',
                                      border: '1px solid var(--error-border)',
                                      borderRadius: '4px',
                                      fontSize: '12px',
                                      fontWeight: '500',
                                      cursor: 'pointer'
                                    }}
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={() => setEditingInventory(prev => ({
                                    ...prev,
                                    [item.id]: {
                                      quantity: item.quantity,
                                      low_stock_threshold: item.low_stock_threshold || 5
                                    }
                                  }))}
                                  style={{
                                    padding: '6px 12px',
                                    backgroundColor: 'var(--primary-color)',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '4px',
                                    fontSize: '12px',
                                    fontWeight: '500',
                                    cursor: 'pointer'
                                  }}
                                >
                                  Edit
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  
                  {/* Summary stats */}
                  <div style={{
                    marginTop: '20px',
                    padding: '16px',
                    backgroundColor: 'var(--background-secondary)',
                    borderRadius: '8px',
                    display: 'flex',
                    gap: '24px',
                    flexWrap: 'wrap'
                  }}>
                    <div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '4px' }}>Total Products</div>
                      <div style={{ fontSize: '20px', fontWeight: '600' }}>{inventory.length}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '4px' }}>Total Stock</div>
                      <div style={{ fontSize: '20px', fontWeight: '600' }}>
                        {inventory.reduce((sum, item) => sum + (item.quantity || 0), 0)}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '4px' }}>Low Stock Items</div>
                      <div style={{ fontSize: '20px', fontWeight: '600', color: 'var(--error-color)' }}>
                        {inventory.filter(item => item.quantity <= (item.low_stock_threshold || 5)).length}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '4px' }}>Inventory Value</div>
                      <div style={{ fontSize: '20px', fontWeight: '600' }}>
                        ${inventory.reduce((sum, item) => sum + ((item.quantity || 0) * (parseFloat(item.purchasing_price) || 0)), 0).toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
            
            {/* Mass Edit Modal */}
            {isMassEditing && (
              <div style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.5)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 9999
              }}>
                <div style={{
                  backgroundColor: 'var(--background-primary)',
                  borderRadius: '8px',
                  padding: '24px',
                  maxWidth: '500px',
                  width: '90%',
                  boxShadow: '0 4px 20px rgba(0, 0, 0, 0.3)'
                }}>
                  <h3 style={{ marginBottom: '20px', fontSize: '18px', fontWeight: '600' }}>
                    Mass Edit Inventory ({selectedInventoryItems.size} items)
                  </h3>
                  
                  <div style={{ marginBottom: '16px' }}>
                    <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', marginBottom: '8px' }}>
                      Quantity (leave empty to skip)
                    </label>
                    <input
                      type="number"
                      min="0"
                      placeholder="Enter quantity"
                      value={massEditValues.quantity}
                      onChange={(e) => setMassEditValues(prev => ({ ...prev, quantity: e.target.value }))}
                      style={{
                        width: '100%',
                        padding: '10px',
                        border: '1px solid var(--border-color)',
                        borderRadius: '4px',
                        backgroundColor: 'var(--background-secondary)',
                        color: 'var(--text-primary)',
                        fontSize: '14px'
                      }}
                    />
                  </div>
                  
                  <div style={{ marginBottom: '16px' }}>
                    <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', marginBottom: '8px' }}>
                      Low Stock Threshold (leave empty to skip)
                    </label>
                    <input
                      type="number"
                      min="0"
                      placeholder="Enter threshold"
                      value={massEditValues.threshold}
                      onChange={(e) => setMassEditValues(prev => ({ ...prev, threshold: e.target.value }))}
                      style={{
                        width: '100%',
                        padding: '10px',
                        border: '1px solid var(--border-color)',
                        borderRadius: '4px',
                        backgroundColor: 'var(--background-secondary)',
                        color: 'var(--text-primary)',
                        fontSize: '14px'
                      }}
                    />
                  </div>

                  <div style={{ marginBottom: '24px' }}>
                    <label style={{ display: 'block', fontSize: '14px', fontWeight: '500', marginBottom: '8px' }}>
                      Fulfillment Type (leave empty to skip)
                    </label>
                    <select
                      value={massEditValues.fulfillmentType}
                      onChange={(e) => setMassEditValues(prev => ({ ...prev, fulfillmentType: e.target.value }))}
                      style={{
                        width: '100%',
                        padding: '10px',
                        border: '1px solid var(--border-color)',
                        borderRadius: '4px',
                        backgroundColor: 'var(--background-secondary)',
                        color: 'var(--text-primary)',
                        fontSize: '14px',
                        cursor: 'pointer'
                      }}
                    >
                      <option value="">-- No Change --</option>
                      <option value="self_managed">Self Managed</option>
                      <option value="platform_warehouse">Warehouse</option>
                    </select>
                  </div>
                  
                  <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                    <button
                      onClick={() => {
                        setIsMassEditing(false);
                        setMassEditValues({ quantity: '', threshold: '', fulfillmentType: '' });
                      }}
                      style={{
                        padding: '10px 20px',
                        backgroundColor: 'var(--background-secondary)',
                        color: 'var(--text-primary)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '4px',
                        fontSize: '14px',
                        fontWeight: '500',
                        cursor: 'pointer'
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleApplyMassEdit}
                      style={{
                        padding: '10px 20px',
                        backgroundColor: 'var(--primary-color)',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        fontSize: '14px',
                        fontWeight: '500',
                        cursor: 'pointer'
                      }}
                    >
                      Apply Changes
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
        
        {/* Create Product Page */}
        {activeMenuItem === 'create' && (
          <div className="products-page">
            {/* Container 1: Header with back button and title */}
            <div className="products-header-container">
              <div className="header-left-section">
                <button className="back-button" onClick={() => handleMenuNavigation('products')}>
                  <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
                    <line x1="19" y1="12" x2="5" y2="12"></line>
                    <polyline points="12 19 5 12 12 5"></polyline>
                  </svg>
                </button>
                <h2>Create Product</h2>
              </div>
              {/* No buttons in the right section */}
            </div>
            
            {/* Main content area - Product Creation Form */}
            <div className="products-list-container" style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
              
              {/* Success/Error Message */}
              {productSubmitMessage && (
                <div style={{
                  position: 'fixed',
                  top: '80px',
                  right: '20px',
                  padding: '12px 24px',
                  borderRadius: '8px',
                  backgroundColor: productSubmitMessage.type === 'success' ? 'var(--success-background)' : 'var(--error-background)',
                  color: productSubmitMessage.type === 'success' ? 'var(--success-text)' : 'var(--error-text)',
                  border: `1px solid ${productSubmitMessage.type === 'success' ? 'var(--success-border)' : 'var(--error-border)'}`,
                  boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
                  zIndex: 1000,
                  fontWeight: '500'
                }}>
                  {productSubmitMessage.text}
                </div>
              )}
              
              <form className="flex flex-col gap-y-4 rounded border bg-white px-4 py-4" style={{ width: '100%', maxWidth: '100%' }} onSubmit={handleProductSubmit}>
                
                {/* 1. PRODUCT CATEGORY SECTION */}
                <div className="mantine-InputWrapper-root mantine-Select-root">
                  <label className="text-base font-medium mantine-InputWrapper-label" htmlFor="product-category">
                    Product Category <span style={{ color: 'var(--text-secondary)', fontWeight: 'normal', fontSize: '12px' }}>(Optional)</span>
                  </label>
                  <select
                    id="product-category"
                    name="category_id"
                    value={productFormData.category_id}
                    onChange={handleProductFormChange}
                    className="mantine-Input-input"
                    style={{ width: '100%', padding: '10px 12px', height: '42px', lineHeight: '42px' }}
                  >
                    <option value="">
                      {productCategories.length > 0 ? 'Select Product Category (Optional)' : 'No categories available'}
                    </option>
                    {productCategories.map(category => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>

                <hr className="mantine-Divider-root" />

                {/* 1.5. SHOP SELECTION SECTION */}
                <div className="mantine-InputWrapper-root mantine-Select-root">
                  <label className="text-base font-medium mantine-InputWrapper-label" htmlFor="product-shop">
                    Shop <span className="mantine-InputWrapper-required mantine-TextInput-required" aria-hidden="true">*</span>
                  </label>
                  <select
                    id="product-shop"
                    name="shop_id"
                    value={productFormData.shop_id || currentShopId || ''}
                    onChange={handleProductFormChange}
                    className="mantine-Input-input"
                    style={{ width: '100%', padding: '10px 12px', height: '42px', lineHeight: '42px' }}
                    required
                  >
                    <option value="">Select a shop *</option>
                    {userShops.map(shop => (
                      <option key={shop.id} value={shop.id}>
                        {shop.name}
                      </option>
                    ))}
                  </select>
                  {currentShopId && !productFormData.shop_id && (
                    <div style={{ fontSize: '12px', color: 'var(--primary-color)', marginTop: '4px' }}>
                      Will be added to: {userShops.find(s => s.id === currentShopId)?.name}
                    </div>
                  )}
                </div>

                <hr className="mantine-Divider-root" />

                {/* 2. PRODUCT NAME SECTION */}
                <div className="mantine-InputWrapper-root mantine-TextInput-root">
                  <label className="mantine-InputWrapper-label mantine-TextInput-label" htmlFor="product-name">
                    Name <span className="mantine-InputWrapper-required mantine-TextInput-required" aria-hidden="true">*</span>
                  </label>
                  <input 
                    type="text" 
                    id="product-name"
                    name="name"
                    value={productFormData.name}
                    onChange={handleProductFormChange}
                    className="mantine-Input-input mantine-TextInput-input" 
                    placeholder="Enter product name" 
                    required
                    aria-required="true"
                  />
                </div>

                <hr className="mantine-Divider-root" />

                {/* 3. DESCRIPTION FIELD - Rich Text Editor */}
                <div className="mantine-InputWrapper-root mantine-3eqw8l">
                  <div className="mantine-InputWrapper-label">
                    Description <span className="mantine-InputWrapper-required" aria-hidden="true">*</span>
                  </div>
                  <div className="mantine-RichTextEditor-root mantine-3eqw8l">
                    <div className="mantine-RichTextEditor-toolbar" role="toolbar" aria-label="Text formatting toolbar">
                      <div className="mantine-RichTextEditor-controlsGroup">
                        <button type="button" className="mantine-RichTextEditor-control" aria-label="Bold" title="Bold" onClick={handleBold}>
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M8 11h4.5a2.5 2.5 0 1 0 0-5H8v5zm10 4.5a4.5 4.5 0 0 1-4.5 4.5H6V4h6.5a4.5 4.5 0 0 1 3.256 7.606A4.498 4.498 0 0 1 18 15.5zM8 13v5h5.5a2.5 2.5 0 1 0 0-5H8z"></path>
                          </svg>
                        </button>
                        <button type="button" className="mantine-RichTextEditor-control" aria-label="Italic" title="Italic" onClick={handleItalic}>
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M15 20H7v-2h2.927l2.116-12H9V4h8v2h-2.927l-2.116 12H15z"></path>
                          </svg>
                        </button>
                        <button type="button" className="mantine-RichTextEditor-control" aria-label="Highlight" title="Highlight" onClick={handleHighlight}>
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M15.243 4.515l-6.738 6.737-.707 2.121-1.04 1.041 2.828 2.829 1.04-1.041 2.122-.707 6.737-6.738-4.242-4.242zm6.364 3.535a1 1 0 0 1 0 1.414l-7.779 7.779-2.12.707-1.415 1.414a1 1 0 0 1-1.414 0l-4.243-4.243a1 1 0 0 1 0-1.414l1.414-1.414.707-2.121 7.779-7.779a1 1 0 0 1 1.414 0l5.657 5.657zm-6.364-.707l1.414 1.414-4.95 4.95-1.414-1.414 4.95-4.95zM4.283 16.89l2.828 2.829-1.414 1.414-4.243-1.414 2.828-2.829z"></path>
                          </svg>
                        </button>
                        <button type="button" className="mantine-RichTextEditor-control" aria-label="Underline" title="Underline" onClick={handleUnderline}>
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M8 3v9a4 4 0 1 0 8 0V3h2v9a6 6 0 1 1-12 0V3h2zM4 20h16v2H4v-2z"></path>
                          </svg>
                        </button>
                        <button type="button" className="mantine-RichTextEditor-control" aria-label="Clear Formatting" title="Clear Formatting" onClick={handleClearFormat}>
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M12.651 14.065L11.605 20H9.574l1.35-7.661-7.41-7.41L4.93 3.515 20.485 19.07l-1.414 1.414-6.42-6.42zm-.878-6.535l.27-1.53h-1.8l-2-2H20v2h-5.927L13.5 9.257 11.773 7.53z"></path>
                          </svg>
                        </button>
                      </div>
                      <div className="mantine-RichTextEditor-controlsGroup">
                        <button type="button" className="mantine-RichTextEditor-control" aria-label="Blockquote" title="Blockquote" onClick={handleBlockquote}>
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M4.583 17.321C3.553 16.227 3 15 3 13.011c0-3.5 2.457-6.637 6.03-8.188l.893 1.378c-3.335 1.804-3.987 4.145-4.247 5.621.537-.278 1.24-.375 1.929-.311 1.804.167 3.226 1.648 3.226 3.489a3.5 3.5 0 0 1-3.5 3.5c-1.073 0-2.099-.49-2.748-1.179zm10 0C13.553 16.227 13 15 13 13.011c0-3.5 2.457-6.637 6.03-8.188l.893 1.378c-3.335 1.804-3.987 4.145-4.247 5.621.537-.278 1.24-.375 1.929-.311 1.804.167 3.226 1.648 3.226 3.489a3.5 3.5 0 0 1-3.5 3.5c-1.073 0-2.099-.49-2.748-1.179z"></path>
                          </svg>
                        </button>
                        <button type="button" className="mantine-RichTextEditor-control" aria-label="Horizontal Line" title="Horizontal Line" onClick={handleHorizontalLine}>
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M2 11h2v2H2v-2zm4 0h12v2H6v-2zm14 0h2v2h-2v-2z"></path>
                          </svg>
                        </button>
                        <button type="button" className="mantine-RichTextEditor-control" aria-label="Bullet List" title="Bullet List" onClick={handleBulletList}>
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M8 4h13v2H8V4zM4.5 6.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm0 7a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm0 6.9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM8 11h13v2H8v-2zm0 7h13v2H8v-2z"></path>
                          </svg>
                        </button>
                        <button type="button" className="mantine-RichTextEditor-control" aria-label="Ordered List" title="Ordered List" onClick={handleOrderedList}>
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M8 4h13v2H8V4zM5 3v3h1v1H3V6h1V4H3V3h2zM3 14v-2.5h2V11H3v-1h3v2.5H4v.5h2v1H3zm2 5.5H3v-1h2V18H3v-1h3v4H3v-1h2v-.5zM8 11h13v2H8v-2zm0 7h13v2H8v-2z"></path>
                          </svg>
                        </button>
                      </div>
                    </div>
                    <div className="mantine-RichTextEditor-content">
                      <div 
                        className="ProseMirror" 
                        contentEditable="true" 
                        role="textbox" 
                        aria-multiline="true" 
                        aria-label="Description" 
                        data-path="description" 
                        id="product-description" 
                        data-placeholder="Enter product description"
                        onInput={handleDescriptionChange}
                        suppressContentEditableWarning={true}
                      >
                      </div>
                    </div>
                  </div>
                </div>

                <hr className="mantine-Divider-root" />

                {/* 4. IMAGES UPLOAD SECTION */}
                <div className="mantine-InputWrapper-root">
                  <div className="font-bold mantine-InputWrapper-label" style={{ marginBottom: '6px' }}>Images</div>
                  <div 
                    className="mantine-Dropzone-root" 
                    aria-label="Upload images"
                    onDrop={handleImageDrop}
                    onDragOver={handleDragOver}
                    onClick={() => document.getElementById('image-upload-input').click()}
                    style={{ cursor: 'pointer' }}
                  >
                    <input 
                      type="file" 
                      id="image-upload-input" 
                      multiple 
                      accept="image/png,image/gif,image/jpeg,image/svg+xml,image/webp,image/avif"
                      onChange={handleImageSelect}
                      style={{ display: 'none' }}
                    />
                    <div className="mantine-Dropzone-inner">
                      <p className="mantine-Dropzone-text">Drag images here or click to select files.</p>
                      <p className="mantine-Dropzone-accept">Accepts: PNG, GIF, JPEG, SVG, WebP, AVIF</p>
                      <p className="mantine-Dropzone-accept">Max 5 files, 1.5MB each</p>
                      <button 
                        type="button" 
                        className="mantine-Button-root" 
                        aria-label="Select files"
                        onClick={(e) => {
                          e.stopPropagation();
                          document.getElementById('image-upload-input').click();
                        }}
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                          <path d="M11 11V5h2v6h6v2h-6v6h-2v-6H5v-2z"></path>
                        </svg>
                        Select files
                      </button>
                    </div>
                  </div>
                  
                  {/* Image Previews */}
                  {imagePreviews.length > 0 && (
                    <div style={{ 
                      marginTop: '15px', 
                      display: 'grid', 
                      gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', 
                      gap: '10px' 
                    }}>
                      {imagePreviews.map((preview, index) => (
                        <div key={index} style={{ 
                          position: 'relative', 
                          borderRadius: '8px', 
                          overflow: 'hidden',
                          border: '1px solid var(--border-color)',
                          aspectRatio: '1/1'
                        }}>
                          <img 
                            src={preview.url} 
                            alt={preview.name}
                            style={{ 
                              width: '100%', 
                              height: '100%', 
                              objectFit: 'cover' 
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(index)}
                            style={{
                              position: 'absolute',
                              top: '5px',
                              right: '5px',
                              background: 'rgba(255, 77, 79, 0.9)',
                              color: 'white',
                              border: 'none',
                              borderRadius: '50%',
                              width: '24px',
                              height: '24px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              fontSize: '16px',
                              fontWeight: 'bold',
                              lineHeight: '1'
                            }}
                            title="Remove image"
                          >
                            ×
                          </button>
                          <div style={{
                            position: 'absolute',
                            bottom: '0',
                            left: '0',
                            right: '0',
                            background: 'rgba(0, 0, 0, 0.6)',
                            color: 'white',
                            padding: '4px 6px',
                            fontSize: '11px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}>
                            {preview.name}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <hr className="mantine-Divider-root" />

                {/* 5. VARIANTS SECTION */}
                <div className="flex items-center justify-between">
                  <div className="font-medium">Variants</div>
                  <button type="button" className="ml-auto mantine-Button-root" aria-label="Add variant">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                      <path d="M11 11V5h2v6h6v2h-6v6h-2v-6H5v-2z"></path>
                    </svg>
                    Add Variant
                  </button>
                </div>

                <hr className="mantine-Divider-root" />

                {/* 6. PRICING SECTION */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Purchasing Price */}
                  <div className="mantine-InputWrapper-root mantine-NumberInput-root">
                    <label className="mantine-InputWrapper-label mantine-NumberInput-label" htmlFor="purchasing-price">
                      Purchasing Price <span className="mantine-InputWrapper-required" aria-hidden="true">*</span>
                    </label>
                    <div className="mantine-NumberInput-wrapper">
                      <svg className="mantine-NumberInput-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                        <path d="M12 22C6.477 22 2 17.523 2 12S6.477 2 12 2s10 4.477 10 10-4.477 10-10 10zm0-2a8 8 0 1 0 0-16 8 8 0 0 0 0 16zm-3.5-6H14a.5.5 0 1 0 0-1h-4a2.5 2.5 0 1 1 0-5h1V6h2v2h2.5v2H10a.5.5 0 1 0 0 1h4a2.5 2.5 0 1 1 0 5h-1v2h-2v-2H8.5v-2z"></path>
                      </svg>
                      <input 
                        type="number" 
                        id="purchasing-price"
                        name="purchasing_price"
                        value={productFormData.purchasing_price}
                        onChange={handleProductFormChange}
                        className="mantine-Input-input mantine-NumberInput-input" 
                        placeholder="Enter purchasing price" 
                        required 
                        step="0.01"
                        min="0"
                        data-path="pricing.purchasing"
                        aria-required="true"
                      />
                      <div className="mantine-NumberInput-controls">
                        <button type="button" className="mantine-NumberInput-control" aria-label="Increment" tabIndex="-1">
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="10" height="10" fill="currentColor">
                            <path d="M12 10.828l-4.95 4.95-1.414-1.414L12 8l6.364 6.364-1.414 1.414z"></path>
                          </svg>
                        </button>
                        <button type="button" className="mantine-NumberInput-control" aria-label="Decrement" tabIndex="-1">
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="10" height="10" fill="currentColor">
                            <path d="M12 13.172l4.95-4.95 1.414 1.414L12 16 5.636 9.636 7.05 8.222z"></path>
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Selling Price */}
                  <div className="mantine-InputWrapper-root mantine-NumberInput-root">
                    <label className="mantine-InputWrapper-label mantine-NumberInput-label" htmlFor="selling-price">
                      Selling Price <span className="mantine-InputWrapper-required" aria-hidden="true">*</span>
                    </label>
                    <div className="mantine-NumberInput-wrapper">
                      <svg className="mantine-NumberInput-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                        <path d="M12 22C6.477 22 2 17.523 2 12S6.477 2 12 2s10 4.477 10 10-4.477 10-10 10zm0-2a8 8 0 1 0 0-16 8 8 0 0 0 0 16zm-3.5-6H14a.5.5 0 1 0 0-1h-4a2.5 2.5 0 1 1 0-5h1V6h2v2h2.5v2H10a.5.5 0 1 0 0 1h4a2.5 2.5 0 1 1 0 5h-1v2h-2v-2H8.5v-2z"></path>
                      </svg>
                      <input 
                        type="number" 
                        id="selling-price"
                        name="selling_price"
                        value={productFormData.selling_price}
                        onChange={handleProductFormChange}
                        className="mantine-Input-input mantine-NumberInput-input" 
                        placeholder="Enter selling price" 
                        required 
                        step="0.01"
                        min="0"
                        data-path="pricing.selling"
                        aria-required="true"
                      />
                      <div className="mantine-NumberInput-controls">
                        <button type="button" className="mantine-NumberInput-control" aria-label="Increment" tabIndex="-1">
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="10" height="10" fill="currentColor">
                            <path d="M12 10.828l-4.95 4.95-1.414-1.414L12 8l6.364 6.364-1.414 1.414z"></path>
                          </svg>
                        </button>
                        <button type="button" className="mantine-NumberInput-control" aria-label="Decrement" tabIndex="-1">
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="10" height="10" fill="currentColor">
                            <path d="M12 13.172l4.95-4.95 1.414 1.414L12 16 5.636 9.636 7.05 8.222z"></path>
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <hr className="mantine-Divider-root" />

                {/* 7. PRODUCT DETAILS SECTION */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Size Field */}
                  <div className="mantine-InputWrapper-root mantine-TextInput-root">
                    <label className="mantine-InputWrapper-label mantine-TextInput-label" htmlFor="product-size">
                      Size
                    </label>
                    <div className="mantine-TextInput-wrapper">
                      <svg className="mantine-TextInput-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                        <path d="M20 3H4c-1.103 0-2 .897-2 2v14c0 1.103.897 2 2 2h16c1.103 0 2-.897 2-2V5c0-1.103-.897-2-2-2zM4 19V5h7v14H4zm9 0V5h7l.001 14H13z"></path>
                      </svg>
                      <input 
                        type="text" 
                        id="product-size"
                        name="size"
                        value={productFormData.size}
                        onChange={handleProductFormChange}
                        className="mantine-Input-input mantine-TextInput-input" 
                        placeholder="Enter size" 
                        data-path="size"
                      />
                    </div>
                  </div>

                  {/* SKU Field */}
                  <div className="mantine-InputWrapper-root mantine-TextInput-root">
                    <label className="mantine-InputWrapper-label mantine-TextInput-label" htmlFor="product-sku">
                      SKU
                    </label>
                    <div className="mantine-TextInput-wrapper">
                      <svg className="mantine-TextInput-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                        <path d="M2 4h20v2H2V4zm0 14h20v2H2v-2zm0-7h20v2H2v-2z"></path>
                      </svg>
                      <input 
                        type="text" 
                        id="product-sku"
                        name="sku"
                        value={productFormData.sku}
                        onChange={handleProductFormChange}
                        className="mantine-Input-input mantine-TextInput-input" 
                        placeholder="Enter SKU" 
                        data-path="sku"
                      />
                    </div>
                  </div>

                  {/* Weight Field */}
                  <div className="mantine-InputWrapper-root mantine-NumberInput-root">
                    <label className="mantine-InputWrapper-label mantine-NumberInput-label" htmlFor="product-weight">
                      Weight
                    </label>
                    <div className="mantine-NumberInput-wrapper">
                      <svg className="mantine-NumberInput-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                        <path d="M12 2c5.523 0 10 4.477 10 10s-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 3l3.5 7h-7L12 7z"></path>
                      </svg>
                      <input 
                        type="number" 
                        id="product-weight"
                        name="weight_grams"
                        value={productFormData.weight_grams}
                        onChange={handleProductFormChange}
                        className="mantine-Input-input mantine-NumberInput-input" 
                        placeholder="Enter weight" 
                        step="0.1"
                        min="0"
                        inputMode="decimal"
                        data-path="weight"
                      />
                    </div>
                  </div>
                </div>

                <hr className="mantine-Divider-root" />

                {/* 8. LINK FIELDS */}
                <div className="grid grid-cols-1 gap-4">
                  {/* Creative Link */}
                  <div className="mantine-InputWrapper-root mantine-TextInput-root">
                    <label className="mantine-InputWrapper-label mantine-TextInput-label" htmlFor="creative-link">
                      Creative Link <span className="mantine-InputWrapper-required" aria-hidden="true">*</span>
                    </label>
                    <div className="mantine-TextInput-wrapper">
                      <svg className="mantine-TextInput-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                        <path d="M17 9.2l-5.5-5.5L9.7 5.5 4.2 11c-.8.8-.8 2 0 2.8l5.5 5.5 1.8-1.8-5.5-5.5 4.5-4.5 5.5 5.5V9.2zM15 13v5l5-5-5-5v5h-2v5h2z"></path>
                      </svg>
                      <input 
                        type="url" 
                        id="creative-link"
                        name="creative_link"
                        value={productFormData.creative_link}
                        onChange={handleProductFormChange}
                        className="mantine-Input-input mantine-TextInput-input" 
                        placeholder="Creative Link" 
                        required 
                        data-path="creativeLink"
                        aria-required="true"
                      />
                    </div>
                  </div>

                  {/* Landing Page Link */}
                  <div className="mantine-InputWrapper-root mantine-TextInput-root">
                    <label className="mantine-InputWrapper-label mantine-TextInput-label" htmlFor="landing-page-link">
                      Landing Page Link <span className="mantine-InputWrapper-required" aria-hidden="true">*</span>
                    </label>
                    <div className="mantine-TextInput-wrapper">
                      <svg className="mantine-TextInput-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                        <path d="M3 3h18a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm1 2v14h16V5H4zm2 2h12v2H6V7zm0 4h12v2H6v-2zm0 4h8v2H6v-2z"></path>
                      </svg>
                      <input 
                        type="url" 
                        id="landing-page-link"
                        name="landing_page_link"
                        value={productFormData.landing_page_link}
                        onChange={handleProductFormChange}
                        className="mantine-Input-input mantine-TextInput-input" 
                        placeholder="Enter landing page link" 
                        required 
                        data-path="landingPageLink"
                        aria-required="true"
                      />
                    </div>
                  </div>
                </div>

                <hr className="mantine-Divider-root" />

                {/* 9. SUBMIT BUTTON */}
                <div className="flex justify-end">
                  <button 
                    type="submit" 
                    className="mantine-Button-root mantine-Button-filled" 
                    aria-label="Create product"
                    disabled={isSubmittingProduct}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                      <path d="M11 11V5h2v6h6v2h-6v6h-2v-6H5v-2z"></path>
                    </svg>
                    {isSubmittingProduct ? 'Creating...' : 'Create Product'}
                  </button>
                </div>

              </form>
            </div>
          </div>
        )}
        
        {/* Edit Product Page */}
        {activeMenuItem.startsWith('edit-product/') && (
          <div className="products-page">
            {/* Container 1: Header with back button and title */}
            <div className="products-header-container">
              <div className="header-left-section">
                <button className="back-button" onClick={() => handleMenuNavigation('products')}>
                  <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
                    <line x1="19" y1="12" x2="5" y2="12"></line>
                    <polyline points="12 19 5 12 12 5"></polyline>
                  </svg>
                </button>
                <h2>Edit Product</h2>
              </div>
              {/* No buttons in the right section */}
            </div>
            
            {/* Main content area - Product Edit Form (Identical to Create) */}
            <div className="products-list-container" style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
              
              {/* Success/Error Message */}
              {productSubmitMessage && (
                <div style={{
                  position: 'fixed',
                  top: '80px',
                  right: '20px',
                  padding: '12px 24px',
                  borderRadius: '8px',
                  backgroundColor: productSubmitMessage.type === 'success' ? 'var(--success-background)' : 'var(--error-background)',
                  color: productSubmitMessage.type === 'success' ? 'var(--success-text)' : 'var(--error-text)',
                  border: `1px solid ${productSubmitMessage.type === 'success' ? 'var(--success-border)' : 'var(--error-border)'}`,
                  boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
                  zIndex: 1000,
                  fontWeight: '500'
                }}>
                  {productSubmitMessage.text}
                </div>
              )}
              
              <form className="flex flex-col gap-y-4 rounded border bg-white px-4 py-4" style={{ width: '100%', maxWidth: '100%' }} onSubmit={handleProductSubmit}>
                
                {/* 1. PRODUCT CATEGORY SECTION */}
                <div className="mantine-InputWrapper-root mantine-Select-root">
                  <label className="text-base font-medium mantine-InputWrapper-label" htmlFor="edit-product-category">
                    Product Category <span style={{ color: 'var(--text-secondary)', fontWeight: 'normal', fontSize: '12px' }}>(Optional)</span>
                  </label>
                  <select
                    id="edit-product-category"
                    name="category_id"
                    value={productFormData.category_id}
                    onChange={handleProductFormChange}
                    className="mantine-Input-input"
                    style={{ width: '100%', padding: '10px 12px', height: '42px', lineHeight: '42px' }}
                  >
                    <option value="">
                      {productCategories.length > 0 ? 'Select Product Category (Optional)' : 'No categories available'}
                    </option>
                    {productCategories.map(category => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>

                <hr className="mantine-Divider-root" />

                {/* 1.5. SHOP SELECTION SECTION */}
                <div className="mantine-InputWrapper-root mantine-Select-root">
                  <label className="text-base font-medium mantine-InputWrapper-label" htmlFor="edit-product-shop">
                    Shop <span className="mantine-InputWrapper-required mantine-TextInput-required" aria-hidden="true">*</span>
                  </label>
                  <select
                    id="edit-product-shop"
                    name="shop_id"
                    value={productFormData.shop_id || currentShopId || ''}
                    onChange={handleProductFormChange}
                    className="mantine-Input-input"
                    style={{ width: '100%', padding: '10px 12px', height: '42px', lineHeight: '42px' }}
                    required
                  >
                    <option value="">Select a shop *</option>
                    {userShops.map(shop => (
                      <option key={shop.id} value={shop.id}>
                        {shop.name}
                      </option>
                    ))}
                  </select>
                  {currentShopId && !productFormData.shop_id && (
                    <div style={{ fontSize: '12px', color: 'var(--primary-color)', marginTop: '4px' }}>
                      Currently linked to: {userShops.find(s => s.id === currentShopId)?.name}
                    </div>
                  )}
                </div>

                <hr className="mantine-Divider-root" />

                {/* 2. PRODUCT NAME SECTION */}
                <div className="mantine-InputWrapper-root mantine-TextInput-root">
                  <label className="mantine-InputWrapper-label mantine-TextInput-label" htmlFor="edit-product-name">
                    Name <span className="mantine-InputWrapper-required mantine-TextInput-required" aria-hidden="true">*</span>
                  </label>
                  <input 
                    type="text" 
                    id="edit-product-name"
                    name="name"
                    value={productFormData.name}
                    onChange={handleProductFormChange}
                    className="mantine-Input-input mantine-TextInput-input" 
                    placeholder="Enter product name" 
                    required
                    aria-required="true"
                  />
                </div>

                <hr className="mantine-Divider-root" />

                {/* 3. DESCRIPTION FIELD - Rich Text Editor */}
                <div className="mantine-InputWrapper-root mantine-3eqw8l">
                  <div className="mantine-InputWrapper-label">
                    Description <span className="mantine-InputWrapper-required" aria-hidden="true">*</span>
                  </div>
                  <div className="mantine-RichTextEditor-root mantine-3eqw8l">
                    <div className="mantine-RichTextEditor-toolbar" role="toolbar" aria-label="Text formatting toolbar">
                      <div className="mantine-RichTextEditor-controlsGroup">
                        <button type="button" className="mantine-RichTextEditor-control" aria-label="Bold" title="Bold" onClick={handleBold}>
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M8 11h4.5a2.5 2.5 0 1 0 0-5H8v5zm10 4.5a4.5 4.5 0 0 1-4.5 4.5H6V4h6.5a4.5 4.5 0 0 1 3.256 7.606A4.498 4.498 0 0 1 18 15.5zM8 13v5h5.5a2.5 2.5 0 1 0 0-5H8z"></path>
                          </svg>
                        </button>
                        <button type="button" className="mantine-RichTextEditor-control" aria-label="Italic" title="Italic" onClick={handleItalic}>
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M15 20H7v-2h2.927l2.116-12H9V4h8v2h-2.927l-2.116 12H15z"></path>
                          </svg>
                        </button>
                        <button type="button" className="mantine-RichTextEditor-control" aria-label="Highlight" title="Highlight" onClick={handleHighlight}>
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M15.243 4.515l-6.738 6.737-.707 2.121-1.04 1.041 2.828 2.829 1.04-1.041 2.122-.707 6.737-6.738-4.242-4.242zm6.364 3.535a1 1 0 0 1 0 1.414l-7.779 7.779-2.12.707-1.415 1.414a1 1 0 0 1-1.414 0l-4.243-4.243a1 1 0 0 1 0-1.414l1.414-1.414.707-2.121 7.779-7.779a1 1 0 0 1 1.414 0l5.657 5.657zm-6.364-.707l1.414 1.414-4.95 4.95-1.414-1.414 4.95-4.95zM4.283 16.89l2.828 2.829-1.414 1.414-4.243-1.414 2.828-2.829z"></path>
                          </svg>
                        </button>
                        <button type="button" className="mantine-RichTextEditor-control" aria-label="Underline" title="Underline" onClick={handleUnderline}>
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M8 3v9a4 4 0 1 0 8 0V3h2v9a6 6 0 1 1-12 0V3h2zM4 20h16v2H4v-2z"></path>
                          </svg>
                        </button>
                        <button type="button" className="mantine-RichTextEditor-control" aria-label="Clear Formatting" title="Clear Formatting" onClick={handleClearFormat}>
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M12.651 14.065L11.605 20H9.574l1.35-7.661-7.41-7.41L4.93 3.515 20.485 19.07l-1.414 1.414-6.42-6.42zm-.878-6.535l.27-1.53h-1.8l-2-2H20v2h-5.927L13.5 9.257 11.773 7.53z"></path>
                          </svg>
                        </button>
                      </div>
                      <div className="mantine-RichTextEditor-controlsGroup">
                        <button type="button" className="mantine-RichTextEditor-control" aria-label="Blockquote" title="Blockquote" onClick={handleBlockquote}>
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M4.583 17.321C3.553 16.227 3 15 3 13.011c0-3.5 2.457-6.637 6.03-8.188l.893 1.378c-3.335 1.804-3.987 4.145-4.247 5.621.537-.278 1.24-.375 1.929-.311 1.804.167 3.226 1.648 3.226 3.489a3.5 3.5 0 0 1-3.5 3.5c-1.073 0-2.099-.49-2.748-1.179zm10 0C13.553 16.227 13 15 13 13.011c0-3.5 2.457-6.637 6.03-8.188l.893 1.378c-3.335 1.804-3.987 4.145-4.247 5.621.537-.278 1.24-.375 1.929-.311 1.804.167 3.226 1.648 3.226 3.489a3.5 3.5 0 0 1-3.5 3.5c-1.073 0-2.099-.49-2.748-1.179z"></path>
                          </svg>
                        </button>
                        <button type="button" className="mantine-RichTextEditor-control" aria-label="Horizontal Line" title="Horizontal Line" onClick={handleHorizontalLine}>
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M2 11h2v2H2v-2zm4 0h12v2H6v-2zm14 0h2v2h-2v-2z"></path>
                          </svg>
                        </button>
                        <button type="button" className="mantine-RichTextEditor-control" aria-label="Bullet List" title="Bullet List" onClick={handleBulletList}>
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M8 4h13v2H8V4zM4.5 6.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm0 7a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm0 6.9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM8 11h13v2H8v-2zm0 7h13v2H8v-2z"></path>
                          </svg>
                        </button>
                        <button type="button" className="mantine-RichTextEditor-control" aria-label="Ordered List" title="Ordered List" onClick={handleOrderedList}>
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M8 4h13v2H8V4zM5 3v3h1v1H3V6h1V4H3V3h2zM3 14v-2.5h2V11H3v-1h3v2.5H4v.5h2v1H3zm2 5.5H3v-1h2V18H3v-1h3v4H3v-1h2v-.5zM8 11h13v2H8v-2zm0 7h13v2H8v-2z"></path>
                          </svg>
                        </button>
                      </div>
                    </div>
                    <div className="mantine-RichTextEditor-content">
                      <div 
                        className="ProseMirror" 
                        contentEditable="true" 
                        role="textbox" 
                        aria-multiline="true" 
                        aria-label="Description" 
                        data-path="description" 
                        id="edit-product-description" 
                        data-placeholder="Enter product description"
                        onInput={handleDescriptionChange}
                        suppressContentEditableWarning={true}
                      >
                      </div>
                    </div>
                  </div>
                </div>

                <hr className="mantine-Divider-root" />

                {/* 4. IMAGES UPLOAD SECTION */}
                <div className="mantine-InputWrapper-root">
                  <div className="font-bold mantine-InputWrapper-label" style={{ marginBottom: '6px' }}>Images</div>
                  <div 
                    className="mantine-Dropzone-root" 
                    aria-label="Upload images"
                    onDrop={handleImageDrop}
                    onDragOver={handleDragOver}
                    onClick={() => document.getElementById('edit-image-upload-input').click()}
                    style={{ cursor: 'pointer' }}
                  >
                    <input 
                      type="file" 
                      id="edit-image-upload-input" 
                      multiple 
                      accept="image/png,image/gif,image/jpeg,image/svg+xml,image/webp,image/avif"
                      onChange={handleImageSelect}
                      style={{ display: 'none' }}
                    />
                    <div className="mantine-Dropzone-inner">
                      <p className="mantine-Dropzone-text">Drag images here or click to select files.</p>
                      <p className="mantine-Dropzone-accept">Accepts: PNG, GIF, JPEG, SVG, WebP, AVIF</p>
                      <p className="mantine-Dropzone-accept">Max 5 files, 1.5MB each</p>
                      <button 
                        type="button" 
                        className="mantine-Button-root" 
                        aria-label="Select files"
                        onClick={(e) => {
                          e.stopPropagation();
                          document.getElementById('edit-image-upload-input').click();
                        }}
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                          <path d="M11 11V5h2v6h6v2h-6v6h-2v-6H5v-2z"></path>
                        </svg>
                        Select files
                      </button>
                    </div>
                  </div>
                  
                  {/* Image Previews */}
                  {imagePreviews.length > 0 && (
                    <div style={{ 
                      marginTop: '15px', 
                      display: 'grid', 
                      gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', 
                      gap: '10px' 
                    }}>
                      {imagePreviews.map((preview, index) => (
                        <div key={index} style={{ 
                          position: 'relative', 
                          borderRadius: '8px', 
                          overflow: 'hidden',
                          border: '1px solid var(--border-color)',
                          aspectRatio: '1/1'
                        }}>
                          <img 
                            src={preview.url} 
                            alt={preview.name}
                            style={{ 
                              width: '100%', 
                              height: '100%', 
                              objectFit: 'cover' 
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(index)}
                            style={{
                              position: 'absolute',
                              top: '5px',
                              right: '5px',
                              background: 'rgba(255, 77, 79, 0.9)',
                              color: 'white',
                              border: 'none',
                              borderRadius: '50%',
                              width: '24px',
                              height: '24px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              fontSize: '16px',
                              fontWeight: 'bold',
                              lineHeight: '1'
                            }}
                            title="Remove image"
                          >
                            ×
                          </button>
                          <div style={{
                            position: 'absolute',
                            bottom: '0',
                            left: '0',
                            right: '0',
                            background: 'rgba(0, 0, 0, 0.6)',
                            color: 'white',
                            padding: '4px 6px',
                            fontSize: '11px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}>
                            {preview.name}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <hr className="mantine-Divider-root" />

                {/* 5. VARIANTS SECTION */}
                <div className="flex items-center justify-between">
                  <div className="font-medium">Variants</div>
                  <button type="button" className="ml-auto mantine-Button-root" aria-label="Add variant">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                      <path d="M11 11V5h2v6h6v2h-6v6h-2v-6H5v-2z"></path>
                    </svg>
                    Add Variant
                  </button>
                </div>

                <hr className="mantine-Divider-root" />

                {/* 6. PRICING SECTION */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Purchasing Price */}
                  <div className="mantine-InputWrapper-root mantine-NumberInput-root">
                    <label className="mantine-InputWrapper-label mantine-NumberInput-label" htmlFor="edit-purchasing-price">
                      Purchasing Price <span className="mantine-InputWrapper-required" aria-hidden="true">*</span>
                    </label>
                    <div className="mantine-NumberInput-wrapper">
                      <svg className="mantine-NumberInput-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                        <path d="M12 22C6.477 22 2 17.523 2 12S6.477 2 12 2s10 4.477 10 10-4.477 10-10 10zm0-2a8 8 0 1 0 0-16 8 8 0 0 0 0 16zm-3.5-6H14a.5.5 0 1 0 0-1h-4a2.5 2.5 0 1 1 0-5h1V6h2v2h2.5v2H10a.5.5 0 1 0 0 1h4a2.5 2.5 0 1 1 0 5h-1v2h-2v-2H8.5v-2z"></path>
                      </svg>
                      <input 
                        type="number" 
                        id="edit-purchasing-price"
                        name="purchasing_price"
                        value={productFormData.purchasing_price}
                        onChange={handleProductFormChange}
                        className="mantine-Input-input mantine-NumberInput-input" 
                        placeholder="Enter purchasing price" 
                        required 
                        step="0.01"
                        min="0"
                        data-path="pricing.purchasing"
                        aria-required="true"
                      />
                      <div className="mantine-NumberInput-controls">
                        <button type="button" className="mantine-NumberInput-control" aria-label="Increment" tabIndex="-1">
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="10" height="10" fill="currentColor">
                            <path d="M12 10.828l-4.95 4.95-1.414-1.414L12 8l6.364 6.364-1.414 1.414z"></path>
                          </svg>
                        </button>
                        <button type="button" className="mantine-NumberInput-control" aria-label="Decrement" tabIndex="-1">
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="10" height="10" fill="currentColor">
                            <path d="M12 13.172l4.95-4.95 1.414 1.414L12 16 5.636 9.636 7.05 8.222z"></path>
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Selling Price */}
                  <div className="mantine-InputWrapper-root mantine-NumberInput-root">
                    <label className="mantine-InputWrapper-label mantine-NumberInput-label" htmlFor="edit-selling-price">
                      Selling Price <span className="mantine-InputWrapper-required" aria-hidden="true">*</span>
                    </label>
                    <div className="mantine-NumberInput-wrapper">
                      <svg className="mantine-NumberInput-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                        <path d="M12 22C6.477 22 2 17.523 2 12S6.477 2 12 2s10 4.477 10 10-4.477 10-10 10zm0-2a8 8 0 1 0 0-16 8 8 0 0 0 0 16zm-3.5-6H14a.5.5 0 1 0 0-1h-4a2.5 2.5 0 1 1 0-5h1V6h2v2h2.5v2H10a.5.5 0 1 0 0 1h4a2.5 2.5 0 1 1 0 5h-1v2h-2v-2H8.5v-2z"></path>
                      </svg>
                      <input 
                        type="number" 
                        id="edit-selling-price"
                        name="selling_price"
                        value={productFormData.selling_price}
                        onChange={handleProductFormChange}
                        className="mantine-Input-input mantine-NumberInput-input" 
                        placeholder="Enter selling price" 
                        required 
                        step="0.01"
                        min="0"
                        data-path="pricing.selling"
                        aria-required="true"
                      />
                      <div className="mantine-NumberInput-controls">
                        <button type="button" className="mantine-NumberInput-control" aria-label="Increment" tabIndex="-1">
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="10" height="10" fill="currentColor">
                            <path d="M12 10.828l-4.95 4.95-1.414-1.414L12 8l6.364 6.364-1.414 1.414z"></path>
                          </svg>
                        </button>
                        <button type="button" className="mantine-NumberInput-control" aria-label="Decrement" tabIndex="-1">
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="10" height="10" fill="currentColor">
                            <path d="M12 13.172l4.95-4.95 1.414 1.414L12 16 5.636 9.636 7.05 8.222z"></path>
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <hr className="mantine-Divider-root" />

                {/* 7. PRODUCT DETAILS SECTION */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Size Field */}
                  <div className="mantine-InputWrapper-root mantine-TextInput-root">
                    <label className="mantine-InputWrapper-label mantine-TextInput-label" htmlFor="edit-product-size">
                      Size
                    </label>
                    <div className="mantine-TextInput-wrapper">
                      <svg className="mantine-TextInput-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                        <path d="M20 3H4c-1.103 0-2 .897-2 2v14c0 1.103.897 2 2 2h16c1.103 0 2-.897 2-2V5c0-1.103-.897-2-2-2zM4 19V5h7v14H4zm9 0V5h7l.001 14H13z"></path>
                      </svg>
                      <input 
                        type="text" 
                        id="edit-product-size"
                        name="size"
                        value={productFormData.size}
                        onChange={handleProductFormChange}
                        className="mantine-Input-input mantine-TextInput-input" 
                        placeholder="Enter size" 
                        data-path="size"
                      />
                    </div>
                  </div>

                  {/* SKU Field */}
                  <div className="mantine-InputWrapper-root mantine-TextInput-root">
                    <label className="mantine-InputWrapper-label mantine-TextInput-label" htmlFor="edit-product-sku">
                      SKU
                    </label>
                    <div className="mantine-TextInput-wrapper">
                      <svg className="mantine-TextInput-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                        <path d="M2 4h20v2H2V4zm0 14h20v2H2v-2zm0-7h20v2H2v-2z"></path>
                      </svg>
                      <input 
                        type="text" 
                        id="edit-product-sku"
                        name="sku"
                        value={productFormData.sku}
                        onChange={handleProductFormChange}
                        className="mantine-Input-input mantine-TextInput-input" 
                        placeholder="Enter SKU" 
                        data-path="sku"
                      />
                    </div>
                  </div>

                  {/* Weight Field */}
                  <div className="mantine-InputWrapper-root mantine-NumberInput-root">
                    <label className="mantine-InputWrapper-label mantine-NumberInput-label" htmlFor="edit-product-weight">
                      Weight (grams)
                    </label>
                    <div className="mantine-NumberInput-wrapper">
                      <svg className="mantine-NumberInput-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                        <path d="M12 2c5.523 0 10 4.477 10 10s-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 2a6 6 0 1 1 0 12 6 6 0 0 1 0-12zm0 2a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"></path>
                      </svg>
                      <input 
                        type="number" 
                        id="edit-product-weight"
                        name="weight_grams"
                        value={productFormData.weight_grams}
                        onChange={handleProductFormChange}
                        className="mantine-Input-input mantine-NumberInput-input" 
                        placeholder="Enter weight in grams" 
                        min="0"
                        step="1"
                        data-path="weight"
                      />
                      <div className="mantine-NumberInput-controls">
                        <button type="button" className="mantine-NumberInput-control" aria-label="Increment" tabIndex="-1">
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="10" height="10" fill="currentColor">
                            <path d="M12 10.828l-4.95 4.95-1.414-1.414L12 8l6.364 6.364-1.414 1.414z"></path>
                          </svg>
                        </button>
                        <button type="button" className="mantine-NumberInput-control" aria-label="Decrement" tabIndex="-1">
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="10" height="10" fill="currentColor">
                            <path d="M12 13.172l4.95-4.95 1.414 1.414L12 16 5.636 9.636 7.05 8.222z"></path>
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <hr className="mantine-Divider-root" />

                {/* 8. OPTIONAL LINKS SECTION */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Creative Link */}
                  <div className="mantine-InputWrapper-root mantine-TextInput-root">
                    <label className="mantine-InputWrapper-label mantine-TextInput-label" htmlFor="edit-creative-link">
                      Creative Link
                    </label>
                    <div className="mantine-TextInput-wrapper">
                      <svg className="mantine-TextInput-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                        <path d="M13.06 8.11l1.415 1.415a7 7 0 0 1 0 9.9l-.354.353a7 7 0 0 1-9.9-9.9l1.415 1.415a5 5 0 1 0 7.071 7.071l.354-.354a5 5 0 0 0 0-7.07l-1.415-1.415 1.415-1.414zm6.718 6.011l-1.414-1.414a5 5 0 1 0-7.071-7.071l-.354.354a5 5 0 0 0 0 7.07l1.415 1.415-1.415 1.414-1.414-1.414a7 7 0 0 1 0-9.9l.354-.353a7 7 0 0 1 9.9 9.9z"></path>
                      </svg>
                      <input 
                        type="url" 
                        id="edit-creative-link"
                        name="creative_link"
                        value={productFormData.creative_link}
                        onChange={handleProductFormChange}
                        className="mantine-Input-input mantine-TextInput-input" 
                        placeholder="https://example.com/creative" 
                        data-path="creative_link"
                      />
                    </div>
                  </div>

                  {/* Landing Page Link */}
                  <div className="mantine-InputWrapper-root mantine-TextInput-root">
                    <label className="mantine-InputWrapper-label mantine-TextInput-label" htmlFor="edit-landing-page-link">
                      Landing Page Link
                    </label>
                    <div className="mantine-TextInput-wrapper">
                      <svg className="mantine-TextInput-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                        <path d="M13.06 8.11l1.415 1.415a7 7 0 0 1 0 9.9l-.354.353a7 7 0 0 1-9.9-9.9l1.415 1.415a5 5 0 1 0 7.071 7.071l.354-.354a5 5 0 0 0 0-7.07l-1.415-1.415 1.415-1.414zm6.718 6.011l-1.414-1.414a5 5 0 1 0-7.071-7.071l-.354.354a5 5 0 0 0 0 7.07l1.415 1.415-1.415 1.414-1.414-1.414a7 7 0 0 1 0-9.9l.354-.353a7 7 0 0 1 9.9 9.9z"></path>
                      </svg>
                      <input 
                        type="url" 
                        id="edit-landing-page-link"
                        name="landing_page_link"
                        value={productFormData.landing_page_link}
                        onChange={handleProductFormChange}
                        className="mantine-Input-input mantine-TextInput-input" 
                        placeholder="https://example.com/product" 
                        data-path="landing_page_link"
                      />
                    </div>
                  </div>
                </div>

                <hr className="mantine-Divider-root" />

                {/* 9. SUBMIT BUTTON */}
                <div style={{ marginTop: '10px' }}>
                  <button type="submit" className="mantine-Button-root mantine-1lcz8xf" disabled={isSubmittingProduct}>
                    <span className="mantine-Button-inner">
                      <svg className="mantine-Button-leftIcon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                        <path d="M10 15.172l9.192-9.193 1.415 1.414L10 18l-6.364-6.364 1.414-1.414z"></path>
                      </svg>
                      <span className="mantine-Button-label">{isSubmittingProduct ? 'Updating Product...' : 'Update Product'}</span>
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Orders Routes - Full Orders Dashboard */}
        {activeMenuItem === 'orders' && (
          <OrdersDashboard shopId={selectedShop !== 'all' ? selectedShop : null} />
        )}

        {/* Apps Route */}
        {activeMenuItem === 'apps' && (
          <>
            <div className="products-header-container">
              <div className="header-left-section">
                <button className="back-button" onClick={() => setActiveMenuItem('overview')}>
                  <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
                    <line x1="19" y1="12" x2="5" y2="12"></line>
                    <polyline points="12 19 5 12 12 5"></polyline>
                  </svg>
                </button>
                <h2>App Integration</h2>
              </div>
              <div className="header-right-section">
                <p className="page-description">Connect and manage your third-party shop</p>
              </div>
            </div>

            {/* Integration Cards Section */}
            <div className="dashboard-section">
              <div className="integration-cards-container">
                {/* Connected Shopify Stores */}
                {loadingConnections ? (
                  <div className="integration-card">
                    <div className="loading-state">Loading connections...</div>
                  </div>
                ) : (() => {
                  // Check if current shop has any connections (when viewing specific shop)
                  const currentShopHasConnections = selectedShop === 'all' 
                    ? shopifyConnections.length > 0 
                    : shopifyConnections.some(conn => conn.shop_id === currentShopId);
                  
                  return currentShopHasConnections;
                })() ? (
                  <>
                    {shopifyConnections
                      .filter(conn => conn.sync_status === 'active')
                      .filter(conn => {
                        // When viewing "all stores", show all integrations
                        // When viewing specific shop, show only that shop's integrations
                        if (selectedShop === 'all') return true;
                        return !currentShopId || conn.shop_id === currentShopId;
                      })
                      .map(conn => (
                      <div key={conn.id} className="integration-card shopify-connected">
                        <div className="integration-card-header">
                          <div className="integration-icon shopify-icon">
                            <img src="https://cdn.shopify.com/shopifycloud/brochure/assets/brand-assets/shopify-logo-primary-logo-456baa801ee66a0a435671082365958316831c9960c480451dd0330bcdae304f.svg" alt="Shopify" width="40" height="40" />
                          </div>
                          <div className="integration-info">
                            <h3>{conn.shop_data?.name || 'Shopify Store'}</h3>
                            <p className={`integration-status status-${conn.sync_status}`}>
                              ✓ Connected
                            </p>
                          </div>
                        </div>
                        <div className="integration-card-body">
                          <div className="connection-details">
                            <div className="detail-row">
                              <span className="detail-label">Store URL:</span>
                              <span className="detail-value">{conn.store_url}</span>
                            </div>
                            <div className="detail-row">
                              <span className="detail-label">Linked Shop:</span>
                              <span className="detail-value">{conn.shop_name}</span>
                            </div>
                            <div className="detail-row">
                              <span className="detail-label">Last Sync:</span>
                              <span className="detail-value">
                                {conn.last_sync_at ? new Date(conn.last_sync_at).toLocaleString() : 'Never'}
                              </span>
                            </div>
                            <div className="detail-row">
                              <span className="detail-label">Access Token:</span>
                              <span className="detail-value token-preview">
                                {conn.access_token_preview || 'N/A'}
                              </span>
                            </div>
                            {conn.shop_data?.phone && (
                              <div className="detail-row">
                                <span className="detail-label">Store Phone:</span>
                                <span className="detail-value">{conn.shop_data.phone}</span>
                              </div>
                            )}
                            {conn.shop_data?.address1 && (
                              <div className="detail-row">
                                <span className="detail-label">Store Address:</span>
                                <span className="detail-value">
                                  {conn.shop_data.address1}, {conn.shop_data.city}, {conn.shop_data.province}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="integration-card-footer">
                          <button 
                            className="btn-secondary btn-sm"
                            onClick={() => handleManualSync(conn.shop_id)}
                            disabled={syncingShops[conn.shop_id]}
                            title={syncingShops[conn.shop_id] ? "Syncing in progress..." : "Manually sync products now"}
                          >
                            {syncingShops[conn.shop_id] ? (
                              <>
                                <svg className="spinning" stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em">
                                  <polyline points="23 4 23 10 17 10"></polyline>
                                  <polyline points="1 20 1 14 7 14"></polyline>
                                  <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
                                </svg>
                                Syncing...
                              </>
                            ) : (
                              <>
                                <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em">
                                  <polyline points="23 4 23 10 17 10"></polyline>
                                  <polyline points="1 20 1 14 7 14"></polyline>
                                  <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
                                </svg>
                                Sync Now
                              </>
                            )}
                          </button>
                          <button 
                            className="btn-secondary btn-sm"
                            onClick={() => handleMenuNavigation('webhook-management')}
                            title="Manage webhooks and real-time notifications"
                          >
                            <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em">
                              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
                            </svg>
                            Manage Webhooks
                          </button>
                          <button 
                            className="btn-secondary btn-sm"
                            onClick={() => handleEditConnection(conn)}
                            disabled={syncingShops[conn.shop_id]}
                            title="Edit connection details"
                          >
                            <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em">
                              <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path>
                            </svg>
                            Edit
                          </button>
                          <button 
                            className="btn-danger btn-sm"
                            onClick={() => handleDisconnect(conn.shop_id)}
                            disabled={syncingShops[conn.shop_id]}
                            title="Disconnect this store"
                          >
                            <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em">
                              <line x1="18" y1="6" x2="6" y2="18"></line>
                              <line x1="6" y1="6" x2="18" y2="18"></line>
                            </svg>
                            Disconnect
                          </button>
                        </div>
                      </div>
                    ))}
                    
                    {/* Disconnected Stores */}
                    {shopifyConnections
                      .filter(conn => conn.sync_status === 'disconnected')
                      .filter(conn => {
                        // When viewing "all stores", show all disconnected integrations
                        // When viewing specific shop, show only that shop's disconnected integrations
                        if (selectedShop === 'all') return true;
                        return !currentShopId || conn.shop_id === currentShopId;
                      })
                      .map(conn => (
                      <div key={conn.id} className="integration-card shopify-disconnected">
                        <div className="integration-card-header">
                          <div className="integration-icon shopify-icon grayscale">
                            <img src="https://cdn.shopify.com/shopifycloud/brochure/assets/brand-assets/shopify-logo-primary-logo-456baa801ee66a0a435671082365958316831c9960c480451dd0330bcdae304f.svg" alt="Shopify" width="40" height="40" />
                          </div>
                          <div className="integration-info">
                            <h3>{conn.shop_data?.name || 'Shopify Store'}</h3>
                            <p className="integration-status status-disconnected">
                              ⚠️ Disconnected
                            </p>
                          </div>
                        </div>
                        <div className="integration-card-body">
                          <div className="connection-details">
                            <div className="detail-row">
                              <span className="detail-label">Store URL:</span>
                              <span className="detail-value">{conn.store_url}</span>
                            </div>
                            <div className="detail-row">
                              <span className="detail-label">Linked Shop:</span>
                              <span className="detail-value">{conn.shop_name}</span>
                            </div>
                            <div className="detail-row">
                              <span className="detail-label">Last Connected:</span>
                              <span className="detail-value">
                                {conn.last_sync_at ? new Date(conn.last_sync_at).toLocaleString() : 'Unknown'}
                              </span>
                            </div>
                          </div>
                          <div className="disconnected-notice">
                            <p>This store was disconnected. You can reconnect with your saved credentials or enter a new access token.</p>
                          </div>
                        </div>
                        <div className="integration-card-footer">
                          <button 
                            className="btn-primary"
                            onClick={() => handleReconnect(conn.id, conn.shop_data?.name || conn.store_url)}
                            title="Reconnect this store"
                          >
                            <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em">
                              <polyline points="23 4 23 10 17 10"></polyline>
                              <polyline points="1 20 1 14 7 14"></polyline>
                              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
                            </svg>
                            Reconnect Store
                          </button>
                          <button 
                            className="btn-secondary btn-sm"
                            onClick={() => handleEditConnection(conn)}
                            title="Edit connection details"
                          >
                            <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em">
                              <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path>
                            </svg>
                            Edit
                          </button>
                          <button 
                            className="btn-danger btn-sm"
                            onClick={() => handleDeleteConnection(conn.shop_id)}
                            title="Permanently delete this connection"
                          >
                            <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em">
                              <polyline points="3 6 5 6 21 6"></polyline>
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            </svg>
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                    
                    {/* Add New Connection Card - Always show to allow adding new integrations */}
                    <div className="integration-card add-new-card">
                      <div className="add-new-content">
                        <div className="add-new-icon">
                          <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="48" width="48">
                            <line x1="12" y1="5" x2="12" y2="19"></line>
                            <line x1="5" y1="12" x2="19" y2="12"></line>
                          </svg>
                        </div>
                        <h3>Add Another Store</h3>
                        <p>Connect additional Shopify stores to your account</p>
                        <button 
                          className="btn-primary" 
                          onClick={() => setShowShopifyModal(true)}
                        >
                          Connect Another Store
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  /* No Connections Yet - Show Default Card */
                  <div className="integration-card">
                    <div className="integration-card-header">
                      <div className="integration-icon shopify-icon">
                        <img src="https://cdn.shopify.com/shopifycloud/brochure/assets/brand-assets/shopify-logo-primary-logo-456baa801ee66a0a435671082365958316831c9960c480451dd0330bcdae304f.svg" alt="Shopify" width="40" height="40" />
                      </div>
                      <div className="integration-info">
                        <h3>Shopify</h3>
                        <p className="integration-status">Not Connected</p>
                      </div>
                    </div>
                    <div className="integration-card-body">
                      <p className="integration-description">
                        Connect your Shopify store to automatically sync products, orders, and inventory. 
                        Your Shopify store will be linked to a shop in your system or created automatically.
                      </p>
                      <div className="integration-features">
                        <div className="feature-item">
                          <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 16 16" height="1em" width="1em">
                            <path d="M10.97 4.97a.75.75 0 0 1 1.07 1.05l-3.99 4.99a.75.75 0 0 1-1.08.02L4.324 8.384a.75.75 0 1 1 1.06-1.06l2.094 2.093 3.473-4.425a.267.267 0 0 1 .02-.022z"/>
                          </svg>
                          <span>Auto product sync</span>
                        </div>
                        <div className="feature-item">
                          <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 16 16" height="1em" width="1em">
                            <path d="M10.97 4.97a.75.75 0 0 1 1.07 1.05l-3.99 4.99a.75.75 0 0 1-1.08.02L4.324 8.384a.75.75 0 1 1 1.06-1.06l2.094 2.093 3.473-4.425a.267.267 0 0 1 .02-.022z"/>
                          </svg>
                          <span>Real-time inventory updates</span>
                        </div>
                        <div className="feature-item">
                          <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 16 16" height="1em" width="1em">
                            <path d="M10.97 4.97a.75.75 0 0 1 1.07 1.05l-3.99 4.99a.75.75 0 0 1-1.08.02L4.324 8.384a.75.75 0 1 1 1.06-1.06l2.094 2.093 3.473-4.425a.267.267 0 0 1 .02-.022z"/>
                          </svg>
                          <span>Order management</span>
                        </div>
                      </div>
                    </div>
                    <div className="integration-card-footer">
                      <button 
                        className="btn-primary" 
                        onClick={() => setShowShopifyModal(true)}
                        title={!selectedShop ? "Select a shop first or connection will create a new shop" : "Connect Shopify"}
                      >
                        <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em">
                          <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path>
                        </svg>
                        Connect Shopify
                      </button>
                    </div>
                  </div>
                )}

                {/* Generic Webhooks Integration */}
                <div className="integration-card">
                  <div className="integration-card-header">
                    <div className="integration-icon">
                      <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="40" width="40" style={{color: 'var(--primary-color)'}}>
                        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
                      </svg>
                    </div>
                    <div className="integration-info">
                      <h3>Generic Webhooks</h3>
                      <p className="integration-status">Ready to Configure</p>
                    </div>
                  </div>
                  <div className="integration-card-body">
                    <p className="integration-description">
                      Create custom webhooks to receive real-time notifications about platform events. 
                      Send data to your own endpoints without requiring any third-party platform connection.
                    </p>
                    <div className="integration-features">
                      <div className="feature-item">
                        <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 16 16" height="1em" width="1em">
                          <path d="M10.97 4.97a.75.75 0 0 1 1.07 1.05l-3.99 4.99a.75.75 0 0 1-1.08.02L4.324 8.384a.75.75 0 1 1 1.06-1.06l2.094 2.093 3.473-4.425a.267.267 0 0 1 .02-.022z"/>
                        </svg>
                        <span>Platform event notifications</span>
                      </div>
                      <div className="feature-item">
                        <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 16 16" height="1em" width="1em">
                          <path d="M10.97 4.97a.75.75 0 0 1 1.07 1.05l-3.99 4.99a.75.75 0 0 1-1.08.02L4.324 8.384a.75.75 0 1 1 1.06-1.06l2.094 2.093 3.473-4.425a.267.267 0 0 1 .02-.022z"/>
                        </svg>
                        <span>Custom endpoint URLs</span>
                      </div>
                      <div className="feature-item">
                        <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 16 16" height="1em" width="1em">
                          <path d="M10.97 4.97a.75.75 0 0 1 1.07 1.05l-3.99 4.99a.75.75 0 0 1-1.08.02L4.324 8.384a.75.75 0 1 1 1.06-1.06l2.094 2.093 3.473-4.425a.267.267 0 0 1 .02-.022z"/>
                        </svg>
                        <span>Secure HMAC signatures</span>
                      </div>
                    </div>
                  </div>
                  <div className="integration-card-footer">
                    <button 
                      className="btn-primary" 
                      onClick={() => handleMenuNavigation('generic-webhooks')}
                      title="Manage Generic Webhooks"
                    >
                      <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em">
                        <path d="M12 5v14M5 12h14"></path>
                      </svg>
                      Manage Webhooks
                    </button>
                  </div>
                </div>

                {/* Placeholder for future integrations */}
                <div className="integration-card coming-soon">
                  <div className="integration-card-header">
                    <div className="integration-icon">
                      <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="32" width="32">
                        <circle cx="12" cy="12" r="10"></circle>
                        <line x1="12" y1="8" x2="12" y2="12"></line>
                        <line x1="12" y1="16" x2="12.01" y2="16"></line>
                      </svg>
                    </div>
                    <div className="integration-info">
                      <h3>More Integrations</h3>
                      <p className="integration-status">Coming Soon</p>
                    </div>
                  </div>
                  <div className="integration-card-body">
                    <p className="integration-description">
                      More e-commerce platform integrations will be available soon. Stay tuned!
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Webhooks Route */}
        {(activeMenuItem === 'webhooks' || activeMenuItem === 'webhook-management') && <WebhookManager selectedShop={selectedShop} />}

        {/* Generic Webhooks Route */}
        {activeMenuItem === 'generic-webhooks' && (
          <GenericWebhookDashboard onBack={() => navigate('/dashboard/apps')} />
        )}

        {/* Statistics Routes - Empty with proper headers now */}
        {activeMenuItem.startsWith('statistics') && (
          <div className="dashboard-section">
            <div className="section-header">
              <h2>{activeMenuItem === 'statistics/products' ? 'Products Statistics' : 
                   activeMenuItem === 'statistics/states' ? 'States Statistics' : 'Statistics'}</h2>
            </div>
            <div className="empty-section-content">
              <p>Statistics content will be available soon.</p>
            </div>
          </div>
        )}

        {/* Payments Route - Empty with proper header now */}
        {activeMenuItem === 'payments' && (
          <div className="dashboard-section">
            <div className="section-header">
              <h2>Payments</h2>
            </div>
            <div className="empty-section-content">
              <p>Payments content will be available soon.</p>
            </div>
          </div>
        )}

        {/* Shop Page */}
        {activeMenuItem === 'shop' && (
          <div className="create-shop-page">
            {/* Header */}
            <div className="products-header-container">
              <div className="header-left-section">
                <button className="back-button" onClick={() => handleMenuNavigation('dashboard')}>
                  <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
                    <line x1="19" y1="12" x2="5" y2="12"></line>
                    <polyline points="12 19 5 12 12 5"></polyline>
                  </svg>
                </button>
                <h2>Shop Management</h2>
              </div>
              <div className="header-right-section">
                <p className="page-description">Manage your online store and settings</p>
              </div>
            </div>
            
            {/* Content container */}
            <div className="products-list-container">
              {isLoadingShops ? (
                <div className="loading-state">
                  <div className="loader"></div>
                  <p>Loading shops...</p>
                </div>
              ) : shopsError ? (
                <div className="error-state">
                  <div className="error-icon">⚠️</div>
                  <h3>Error Loading Shops</h3>
                  <p>{shopsError}</p>
                  <button className="retry-button" onClick={fetchShops}>Try Again</button>
                </div>
              ) : userShops.length === 0 ? (
                <div className="empty-products">
                  <div className="empty-icon">🏪</div>
                  <h3>No Shops Yet</h3>
                  <p>Create your first shop to start selling</p>
                  <button 
                    className="create-shop-button"
                    onClick={() => handleMenuNavigation('shop/create')}
                  >
                    Create Shop
                  </button>
                </div>
              ) : (
                <div className="shops-grid">
                  {userShops.map(shop => (
                    <div 
                      key={shop.id} 
                      className={`shop-card ${currentShopId === shop.id ? 'active-shop' : ''}`}
                      onClick={() => {
                        setCurrentShopId(shop.id);
                        setSelectedShop(shop.id);
                      }}
                    >
                      {currentShopId === shop.id && (
                        <div className="active-badge">
                          <span>✓ Active</span>
                        </div>
                      )}
                      
                      <div className="shop-card-header">
                        <div className="shop-logo">
                          {shop.logo_url ? (
                            <img src={`http://localhost:5000${shop.logo_url}`} alt={shop.name} />
                          ) : (
                            <div className="shop-logo-placeholder">
                              {shop.name.charAt(0).toUpperCase()}
                            </div>
                          )}
                        </div>
                        {/* Only show status badge for inactive/suspended shops or when not selected */}
                        {(shop.status !== 'active' || currentShopId !== shop.id) && (
                          <div className="shop-status">
                            <span className={`status-badge status-${shop.status}`}>
                              {shop.status}
                            </span>
                          </div>
                        )}
                      </div>
                      
                      <div className="shop-card-content">
                        <h3 className="shop-name">{shop.name}</h3>
                        {shop.description && (
                          <p className="shop-description">{shop.description}</p>
                        )}
                        
                        <div className="shop-location">
                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                            <circle cx="12" cy="10" r="3"></circle>
                          </svg>
                          <span>
                            {[shop.city, shop.state].filter(Boolean).join(', ') || 'Location not set'}
                          </span>
                        </div>
                        
                        <div className="shop-stats">
                          <div className="stat-item">
                            <span className="stat-value">{shop.product_count || 0}</span>
                            <span className="stat-label">Products</span>
                          </div>
                          <div className="stat-item">
                            <span className="stat-value">{shop.active_products || 0}</span>
                            <span className="stat-label">Active</span>
                          </div>
                          <div className="stat-item">
                            <span className="stat-value">{shop.total_inventory || 0}</span>
                            <span className="stat-label">Stock</span>
                          </div>
                        </div>
                        
                        <div className="shop-actions">
                          <button 
                            className="shop-action-btn primary"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleShopChange(shop.id); // Select this shop properly
                              handleMenuNavigation('shop/settings'); // Then navigate to settings
                            }}
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <circle cx="12" cy="12" r="3"></circle>
                              <path d="M12 1v6m0 6v6m5.2-13.8 4.2 4.2m-4.2 4.2 4.2 4.2M1 12h6m6 0h6m-13.8 5.2 4.2 4.2m-4.2-4.2 4.2-4.2"></path>
                            </svg>
                            Settings
                          </button>
                          <button 
                            className="shop-action-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleShopChange(shop.id); // Select this shop properly
                              handleMenuNavigation('products'); // Then navigate to products
                            }}
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M20 7h-9M14 17H5m0 0v-5.5A2.5 2.5 0 0 1 7.5 9h0A2.5 2.5 0 0 1 10 11.5V17H5Z"></path>
                            </svg>
                            Products
                          </button>
                        </div>
                      </div>
                      
                      <div className="shop-card-footer">
                        <span className="shop-created">
                          Created {new Date(shop.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Shop Settings Page */}
        {activeMenuItem === 'shop/settings' && (
          <div className="create-shop-page">
            {/* Header with back button */}
            <div className="products-header-container">
              <div className="header-left-section">
                <button className="back-button" onClick={() => handleMenuNavigation('shop')}>
                  <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
                    <line x1="19" y1="12" x2="5" y2="12"></line>
                    <polyline points="12 19 5 12 12 5"></polyline>
                  </svg>
                </button>
                <h2>Shop Settings</h2>
              </div>
              <div className="header-right-section">
                <p className="page-description">
                  {selectedShop === 'all' 
                    ? 'Select a shop to edit its settings' 
                    : 'Configure your shop preferences and options'}
                </p>
              </div>
            </div>
            
            {/* Content container */}
            {selectedShop === 'all' ? (
              /* Show shop selection cards when "All Stores" is selected */
              <div className="products-list-container">
                {isLoadingShops ? (
                  <div className="empty-products">
                    <div className="empty-icon">⏳</div>
                    <h3>Loading Shops...</h3>
                    <p>Please wait while we fetch your shops</p>
                  </div>
                ) : userShops.length === 0 ? (
                  <div className="empty-products">
                    <div className="empty-icon">🏪</div>
                    <h3>No Shops Available</h3>
                    <p>Create a shop first to configure its settings</p>
                    <button 
                      className="btn-primary"
                      onClick={() => handleMenuNavigation('shop/create')}
                      style={{ marginTop: '20px' }}
                    >
                      Create Your First Shop
                    </button>
                  </div>
                ) : (
                  <div style={{ padding: '20px' }}>
                    <h3 style={{ marginBottom: '20px', color: 'var(--text-primary)' }}>Select a Shop to Edit</h3>
                    <div className="shops-grid">
                      {userShops.map(shop => (
                        <div 
                          key={shop.id} 
                          className="shop-card"
                          onClick={() => {
                            setSelectedShop(shop.id);
                            // Load shop data for editing
                            setShopFormData({
                              name: shop.name ?? '',
                              description: shop.description ?? '',
                              phone: shop.phone ?? '',
                              country: shop.country ?? '',
                              state: shop.state ?? '',
                              city: shop.city ?? '',
                              street_address: shop.street_address ?? '',
                              logo: null,
                              facebook: shop.facebook ?? '',
                              instagram: shop.instagram ?? '',
                              linkedin: shop.linkedin ?? '',
                              tiktok: shop.tiktok ?? '',
                              twitter: shop.twitter ?? '',
                              viber: shop.viber ?? '',
                              whatsapp: shop.whatsapp ?? '',
                              youtube: shop.youtube ?? '',
                              commercial_register_id: shop.commercial_register ?? '',
                              registration_article: shop.registration_article ?? '',
                              tax_id: shop.tax_id ?? '',
                              statistical_id: shop.statistical_id ?? ''
                            });
                            if (shop.logo_url) {
                              setShopLogoPreview(`http://localhost:5000${shop.logo_url}`);
                            } else {
                              setShopLogoPreview(null);
                            }
                          }}
                        >
                          <div className="shop-card-header">
                            <div className="shop-logo">
                              {shop.logo_url ? (
                                <img src={`http://localhost:5000${shop.logo_url}`} alt={shop.name} />
                              ) : (
                                <div className="shop-logo-placeholder">
                                  {shop.name.charAt(0).toUpperCase()}
                                </div>
                              )}
                            </div>
                            <div className="shop-status">
                              <span className={`status-badge status-${shop.status}`}>
                                {shop.status}
                              </span>
                            </div>
                          </div>
                          
                          <div className="shop-card-content">
                            <h3 className="shop-name">{shop.name}</h3>
                            {shop.description && (
                              <p className="shop-description">{shop.description}</p>
                            )}
                            
                            <div className="shop-location">
                              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                                <circle cx="12" cy="10" r="3"></circle>
                              </svg>
                              <span>
                                {[shop.city, shop.state].filter(Boolean).join(', ') || 'Location not set'}
                              </span>
                            </div>
                            
                            <div className="shop-actions" style={{ marginTop: '15px' }}>
                              <button 
                                className="shop-action-btn primary"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedShop(shop.id);
                                  // Load shop data for editing
                                  setShopFormData({
                                    name: shop.name ?? '',
                                    description: shop.description ?? '',
                                    phone: shop.phone ?? '',
                                    country: shop.country ?? '1', // Default to Algeria (id=1)
                                    state: shop.state ?? '',
                                    city: shop.city ?? '',
                                    street_address: shop.street_address ?? '',
                                    logo: null,
                                    facebook: shop.facebook ?? '',
                                    instagram: shop.instagram ?? '',
                                    linkedin: shop.linkedin ?? '',
                                    tiktok: shop.tiktok ?? '',
                                    twitter: shop.twitter ?? '',
                                    viber: shop.viber ?? '',
                                    whatsapp: shop.whatsapp ?? '',
                                    youtube: shop.youtube ?? '',
                                    commercial_register_id: shop.commercial_register ?? '',
                                    registration_article: shop.registration_article ?? '',
                                    tax_id: shop.tax_id ?? '',
                                    statistical_id: shop.statistical_id ?? ''
                                  });
                                  if (shop.logo_url) {
                                    setShopLogoPreview(`http://localhost:5000${shop.logo_url}`);
                                  } else {
                                    setShopLogoPreview(null);
                                  }
                                }}
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                  <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path>
                                </svg>
                                Edit Settings
                              </button>
                            </div>
                          </div>
                          
                          <div className="shop-card-footer">
                            <span className="shop-created">
                              Created {new Date(shop.created_at).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Show edit form when a specific shop is selected */
              <div className="products-list-container">
                <form className="product-form" onSubmit={(e) => {
                  e.preventDefault();
                  // Find the shop object to get its actual ID
                  const shop = userShops.find(s => s.id === selectedShop);
                  if (shop) {
                    // Use database_id if available, otherwise use id
                    const shopIdForUpdate = shop.database_id || shop.id;
                    handleShopUpdate(shopIdForUpdate);
                  }
                }}>
                  {/* Section 1: Basic Information */}
                  <div className="form-section">
                    <h3>Basic Information</h3>
                    
                    <div className="form-group">
                      <label htmlFor="shop-name">Store Name <span className="required">*</span></label>
                      <input
                        type="text"
                        id="shop-name"
                        value={shopFormData.name}
                        onChange={(e) => handleShopFormChange('name', e.target.value)}
                        placeholder="Enter your store name"
                        required
                      />
                    </div>
                    
                    <div className="form-group">
                      <label htmlFor="shop-description">Store Description</label>
                      <textarea
                        id="shop-description"
                        value={shopFormData.description}
                        onChange={(e) => handleShopFormChange('description', e.target.value)}
                        placeholder="Describe your store..."
                        rows="4"
                        style={{ 
                          width: '100%', 
                          padding: '12px', 
                          border: '1px solid var(--border-color)', 
                          borderRadius: '4px',
                          fontFamily: 'inherit',
                          fontSize: '14px',
                          color: 'var(--text-primary)',
                          backgroundColor: 'var(--background-primary)',
                          resize: 'vertical'
                        }}
                      />
                    </div>
                    
                    <div className="form-group">
                      <label htmlFor="shop-phone">Phone Number <span className="required">*</span></label>
                      <input
                        type="tel"
                        id="shop-phone"
                        value={shopFormData.phone}
                        onChange={(e) => handleShopFormChange('phone', e.target.value)}
                        placeholder="+213 XX XX XX XX"
                        required
                      />
                    </div>
                  </div>
                  
                  {/* Section 2: Location */}
                  <div className="form-section">
                    <h3>Location</h3>
                    
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="shop-country">Country <span className="required">*</span></label>
                        <select
                          id="shop-country"
                          value={shopFormData.country}
                          onChange={(e) => handleShopFormChange('country', e.target.value)}
                          required
                        >
                          <option value="">Select Country</option>
                          {countries.map(country => (
                            <option key={country.id} value={country.id}>{country.name}</option>
                          ))}
                        </select>
                      </div>
                      
                      <div className="form-group">
                        <label htmlFor="shop-state">State/Province <span className="required">*</span></label>
                        <input
                          type="text"
                          id="shop-state"
                          value={shopFormData.state}
                          onChange={(e) => handleShopFormChange('state', e.target.value)}
                          placeholder="Enter state/province"
                          required
                        />
                      </div>
                    </div>
                    
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="shop-city">City</label>
                        <input
                          type="text"
                          id="shop-city"
                          value={shopFormData.city}
                          onChange={(e) => handleShopFormChange('city', e.target.value)}
                          placeholder="Enter city"
                        />
                      </div>
                      
                      <div className="form-group">
                        <label htmlFor="shop-street">Street Address <span className="required">*</span></label>
                        <input
                          type="text"
                          id="shop-street"
                          value={shopFormData.street_address}
                          onChange={(e) => handleShopFormChange('street_address', e.target.value)}
                          placeholder="Enter your street address"
                          required
                        />
                      </div>
                    </div>
                  </div>
                  
                  {/* Section 3: Shop Logo */}
                  <div className="form-section">
                    <h3>Shop Logo</h3>
                    
                    <div className="form-group">
                      <label>Upload Logo (Max 1.5MB)</label>
                      <div className="image-upload-area">
                        {!shopLogoPreview ? (
                          <div className="upload-prompt">
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              onChange={handleShopLogoSelect}
                              id="shop-logo-upload"
                              style={{ display: 'none' }}
                            />
                            <label htmlFor="shop-logo-upload" className="upload-label">
                              <div className="upload-icon">📷</div>
                              <p>Click to upload logo</p>
                              <span className="upload-hint">JPG, PNG or WebP (max 1.5MB)</span>
                            </label>
                          </div>
                        ) : (
                          <div className="uploaded-image-preview">
                            <img src={shopLogoPreview} alt="Logo preview" />
                            <button type="button" className="remove-image-btn" onClick={removeShopLogo}>
                              ✕ Remove
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  {/* Section 4: Social Media Links */}
                  <div className="form-section">
                    <h3>Social Media Links</h3>
                    
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="shop-facebook">
                          <i className="fa fa-facebook social-icon"></i> Facebook
                        </label>
                        <input
                          type="url"
                          id="shop-facebook"
                          value={shopFormData.facebook}
                          onChange={(e) => handleShopFormChange('facebook', e.target.value)}
                          placeholder="https://facebook.com/yourpage"
                        />
                      </div>
                      
                      <div className="form-group">
                        <label htmlFor="shop-instagram">
                          <i className="fa fa-instagram social-icon"></i> Instagram
                        </label>
                        <input
                          type="url"
                          id="shop-instagram"
                          value={shopFormData.instagram}
                          onChange={(e) => handleShopFormChange('instagram', e.target.value)}
                          placeholder="https://instagram.com/yourpage"
                        />
                      </div>
                    </div>
                    
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="shop-linkedin">
                          <i className="fa fa-linkedin social-icon"></i> LinkedIn
                        </label>
                        <input
                          type="url"
                          id="shop-linkedin"
                          value={shopFormData.linkedin}
                          onChange={(e) => handleShopFormChange('linkedin', e.target.value)}
                          placeholder="https://linkedin.com/company/yourcompany"
                        />
                      </div>
                      
                      <div className="form-group">
                        <label htmlFor="shop-tiktok">
                          <i className="fa fa-music social-icon"></i> TikTok
                        </label>
                        <input
                          type="url"
                          id="shop-tiktok"
                          value={shopFormData.tiktok}
                          onChange={(e) => handleShopFormChange('tiktok', e.target.value)}
                          placeholder="https://tiktok.com/@yourpage"
                        />
                      </div>
                    </div>
                    
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="shop-twitter">
                          <i className="fa fa-twitter social-icon"></i> X (Twitter)
                        </label>
                        <input
                          type="url"
                          id="shop-twitter"
                          value={shopFormData.twitter}
                          onChange={(e) => handleShopFormChange('twitter', e.target.value)}
                          placeholder="https://twitter.com/yourpage"
                        />
                      </div>
                      
                      <div className="form-group">
                        <label htmlFor="shop-viber">
                          <i className="fa fa-phone social-icon"></i> Viber
                        </label>
                        <input
                          type="tel"
                          id="shop-viber"
                          value={shopFormData.viber}
                          onChange={(e) => handleShopFormChange('viber', e.target.value)}
                          placeholder="+213 XX XX XX XX"
                        />
                      </div>
                    </div>
                    
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="shop-whatsapp">
                          <i className="fa fa-whatsapp social-icon"></i> WhatsApp
                        </label>
                        <input
                          type="tel"
                          id="shop-whatsapp"
                          value={shopFormData.whatsapp}
                          onChange={(e) => handleShopFormChange('whatsapp', e.target.value)}
                          placeholder="+213 XX XX XX XX"
                        />
                      </div>
                      
                      <div className="form-group">
                        <label htmlFor="shop-youtube">
                          <i className="fa fa-youtube-play social-icon"></i> YouTube
                        </label>
                        <input
                          type="url"
                          id="shop-youtube"
                          value={shopFormData.youtube}
                          onChange={(e) => handleShopFormChange('youtube', e.target.value)}
                          placeholder="https://youtube.com/@yourchannel"
                        />
                      </div>
                    </div>
                  </div>
                  
                  {/* Section 5: Legal Information */}
                  <div className="form-section">
                    <h3>Legal Information</h3>
                    
                    <div className="form-row">
                      <div className="form-group">
                        <label htmlFor="commercial-register">Commercial Register Number</label>
                        <input
                          type="text"
                          id="commercial-register"
                          value={shopFormData.commercial_register}
                          onChange={(e) => handleShopFormChange('commercial_register', e.target.value)}
                          placeholder="Enter commercial register number"
                        />
                      </div>
                      
                      <div className="form-group">
                        <label htmlFor="tax-id">Tax ID</label>
                        <input
                          type="text"
                          id="tax-id"
                          value={shopFormData.tax_id}
                          onChange={(e) => handleShopFormChange('tax_id', e.target.value)}
                          placeholder="Enter tax identification number"
                        />
                      </div>
                    </div>
                    
                    <div className="form-group">
                      <label htmlFor="statistical-id">Statistical ID</label>
                      <input
                        type="text"
                        id="statistical-id"
                        value={shopFormData.statistical_id}
                        onChange={(e) => handleShopFormChange('statistical_id', e.target.value)}
                        placeholder="Enter statistical identification number"
                      />
                    </div>
                  </div>
                  
                  {/* Form Actions */}
                  <div className="form-actions">
                    <button 
                      type="button" 
                      className="btn-secondary"
                      onClick={() => setSelectedShop('all')}
                    >
                      Cancel
                    </button>
                    <div style={{ flex: 1 }}></div>
                    <button 
                      type="button" 
                      className="btn-secondary"
                      style={{ 
                        backgroundColor: '#dc3545',
                        color: 'white',
                        border: 'none'
                      }}
                      onClick={() => {
                        const shop = userShops.find(s => s.id === selectedShop);
                        if (shop) {
                          const shopIdForDelete = shop.database_id || shop.id;
                          handleShopDelete(shopIdForDelete);
                        }
                      }}
                      disabled={isSubmittingShop}
                    >
                      Delete Shop
                    </button>
                    <button 
                      type="submit" 
                      className="btn-primary"
                      disabled={isSubmittingShop}
                    >
                      {isSubmittingShop ? 'Updating...' : 'Update Shop'}
                    </button>
                  </div>
                  
                  {shopSubmitMessage && (
                    <div className={`submit-message ${shopSubmitMessage.type}`}>
                      {shopSubmitMessage.text}
                    </div>
                  )}
                </form>
              </div>
            )}
          </div>
        )}

        {/* Create Shop Page */}
        {activeMenuItem === 'shop/create' && (
          <div className="create-shop-page">
            {/* Container 1: Header with back button and title */}
            <div className="products-header-container">
              <div className="header-left-section">
                <button className="back-button" onClick={() => handleMenuNavigation('shop')}>
                  <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
                    <line x1="19" y1="12" x2="5" y2="12"></line>
                    <polyline points="12 19 5 12 12 5"></polyline>
                  </svg>
                </button>
                <h2>Create Your Shop</h2>
              </div>
              <div className="header-right-section">
                <p className="page-description">Set up your online store and start selling</p>
              </div>
            </div>
            
            {/* Container 2: Form content */}
            <div className="products-list-container">
              <form className="product-form" onSubmit={handleShopSubmit}>
              {/* Section 1: Basic Information */}
              <div className="form-section">
                <h3>Basic Information</h3>
                
                <div className="form-group">
                  <label htmlFor="shop-name">Store Name <span className="required">*</span></label>
                  <input
                    type="text"
                    id="shop-name"
                    value={shopFormData.name}
                    onChange={(e) => handleShopFormChange('name', e.target.value)}
                    placeholder="Enter your store name"
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="shop-description">Store Description</label>
                  <div className="rich-text-editor">
                    <div className="editor-toolbar">
                      <button type="button" onClick={handleBold} title="Bold" className="toolbar-btn">
                        <span style={{ fontWeight: 'bold' }}>B</span>
                      </button>
                      <button type="button" onClick={handleItalic} title="Italic" className="toolbar-btn">
                        <span style={{ fontStyle: 'italic' }}>I</span>
                      </button>
                      <button type="button" onClick={handleUnderline} title="Underline" className="toolbar-btn">
                        <span style={{ textDecoration: 'underline' }}>U</span>
                      </button>
                      <button type="button" onClick={handleHighlight} title="Highlight" className="toolbar-btn">
                        <span style={{ backgroundColor: '#ffeb3b', padding: '0 4px' }}>H</span>
                      </button>
                      <button type="button" onClick={handleClearFormat} title="Clear Format" className="toolbar-btn">
                        ✕
                      </button>
                      <div className="toolbar-divider"></div>
                      <button type="button" onClick={handleBlockquote} title="Quote" className="toolbar-btn">
                        ❝❞
                      </button>
                      <button type="button" onClick={handleHorizontalLine} title="Horizontal Line" className="toolbar-btn">
                        ―
                      </button>
                      <button type="button" onClick={handleBulletList} title="Bullet List" className="toolbar-btn">
                        • List
                      </button>
                      <button type="button" onClick={handleOrderedList} title="Numbered List" className="toolbar-btn">
                        1. List
                      </button>
                    </div>
                    <div
                      id="shop-description"
                      className="ProseMirror"
                      contentEditable="true"
                      data-path="shop-description"
                      onInput={handleShopDescriptionChange}
                      suppressContentEditableWarning={true}
                      style={{ minHeight: '150px', padding: '12px', border: '1px solid var(--border-color)', borderRadius: '4px' }}
                    >
                      {/* Rich text editor for shop description */}
                    </div>
                  </div>
                </div>
                
                <div className="form-group">
                  <label htmlFor="shop-phone">Phone Number <span className="required">*</span></label>
                  <input
                    type="tel"
                    id="shop-phone"
                    value={shopFormData.phone}
                    onChange={(e) => handleShopFormChange('phone', e.target.value)}
                    placeholder="+213 XX XX XX XX"
                    required
                  />
                </div>
              </div>
              
              {/* Section 2: Location */}
              <div className="form-section">
                <h3>Location</h3>
                
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="shop-country">Country <span className="required">*</span></label>
                    <select
                      id="shop-country"
                      value={shopFormData.country}
                      onChange={(e) => handleShopFormChange('country', e.target.value)}
                      required
                    >
                      <option value="">Select Country</option>
                      {countries.map(country => (
                        <option key={country.id} value={country.id}>{country.name}</option>
                      ))}
                    </select>
                  </div>
                  
                  <div className="form-group autocomplete-wrapper">
                    <label htmlFor="shop-state">State/Province <span className="required">*</span></label>
                    <input
                      type="text"
                      id="shop-state"
                      value={shopFormData.state}
                      onChange={(e) => handleStateInputChange(e.target.value)}
                      onFocus={() => {
                        setShowStateSuggestions(true);
                        if (stateSuggestions.length === 0) setStateSuggestions(states);
                      }}
                      onBlur={() => setTimeout(() => setShowStateSuggestions(false), 200)}
                      placeholder="Type to search state..."
                      disabled={!shopFormData.country || loadingLocations}
                      required
                    />
                    {showStateSuggestions && stateSuggestions.length > 0 && (
                      <div className="autocomplete-dropdown">
                        {stateSuggestions.map(state => (
                          <div
                            key={state.id}
                            className="autocomplete-item"
                            onClick={() => handleStateSelect(state.name)}
                          >
                            {state.name} {state.code && `(${state.code})`}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                
                <div className="form-row">
                  <div className="form-group autocomplete-wrapper">
                    <label htmlFor="shop-city">City</label>
                    <input
                      type="text"
                      id="shop-city"
                      value={shopFormData.city}
                      onChange={(e) => handleCityInputChange(e.target.value)}
                      onFocus={() => {
                        setShowCitySuggestions(true);
                        if (citySuggestions.length === 0) setCitySuggestions(cities);
                      }}
                      onBlur={() => setTimeout(() => setShowCitySuggestions(false), 200)}
                      placeholder={shopFormData.state ? "Type to search city or enter custom..." : "Select state first"}
                      disabled={!shopFormData.state || loadingLocations}
                    />
                    {showCitySuggestions && citySuggestions.length > 0 && (
                      <div className="autocomplete-dropdown">
                        {citySuggestions.map(city => (
                          <div
                            key={city.id}
                            className="autocomplete-item"
                            onClick={() => handleCitySelect(city.name)}
                          >
                            {city.name}
                          </div>
                        ))}
                      </div>
                    )}
                    {shopFormData.state && citySuggestions.length === 0 && shopFormData.city && !loadingLocations && (
                      <small className="form-note">✓ Using custom city name</small>
                    )}
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="shop-street">Street Address <span className="required">*</span></label>
                    <input
                      type="text"
                      id="shop-street"
                      value={shopFormData.street_address}
                      onChange={(e) => handleShopFormChange('street_address', e.target.value)}
                      placeholder="Enter your street address"
                      required
                    />
                  </div>
                </div>
              </div>
              
              {/* Section 3: Shop Logo */}
              <div className="form-section">
                <h3>Shop Logo</h3>
                
                <div className="form-group">
                  <label>Upload Logo (Max 1.5MB)</label>
                  <div className="image-upload-area">
                    {!shopLogoPreview ? (
                      <div className="upload-prompt">
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleShopLogoSelect}
                          id="shop-logo-upload"
                          style={{ display: 'none' }}
                        />
                        <label htmlFor="shop-logo-upload" className="upload-label">
                          <div className="upload-icon">📷</div>
                          <p>Click to upload logo</p>
                          <span className="upload-hint">JPG, PNG or WebP (max 1.5MB)</span>
                        </label>
                      </div>
                    ) : (
                      <div className="uploaded-image-preview">
                        <img src={shopLogoPreview} alt="Logo preview" />
                        <button type="button" className="remove-image-btn" onClick={removeShopLogo}>
                          ✕ Remove
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              
              {/* Section 4: Social Media Links */}
              <div className="form-section">
                <h3>Social Media Links</h3>
                
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="shop-facebook">
                      <i className="fa fa-facebook social-icon"></i> Facebook
                    </label>
                    <input
                      type="url"
                      id="shop-facebook"
                      value={shopFormData.facebook}
                      onChange={(e) => handleShopFormChange('facebook', e.target.value)}
                      placeholder="https://facebook.com/yourpage"
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="shop-instagram">
                      <i className="fa fa-instagram social-icon"></i> Instagram
                    </label>
                    <input
                      type="url"
                      id="shop-instagram"
                      value={shopFormData.instagram}
                      onChange={(e) => handleShopFormChange('instagram', e.target.value)}
                      placeholder="https://instagram.com/yourpage"
                    />
                  </div>
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="shop-linkedin">
                      <i className="fa fa-linkedin social-icon"></i> LinkedIn
                    </label>
                    <input
                      type="url"
                      id="shop-linkedin"
                      value={shopFormData.linkedin}
                      onChange={(e) => handleShopFormChange('linkedin', e.target.value)}
                      placeholder="https://linkedin.com/company/yourcompany"
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="shop-tiktok">
                      <i className="fa fa-music social-icon"></i> TikTok
                    </label>
                    <input
                      type="url"
                      id="shop-tiktok"
                      value={shopFormData.tiktok}
                      onChange={(e) => handleShopFormChange('tiktok', e.target.value)}
                      placeholder="https://tiktok.com/@yourpage"
                    />
                  </div>
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="shop-twitter">
                      <i className="fa fa-twitter social-icon"></i> X (Twitter)
                    </label>
                    <input
                      type="url"
                      id="shop-twitter"
                      value={shopFormData.twitter}
                      onChange={(e) => handleShopFormChange('twitter', e.target.value)}
                      placeholder="https://x.com/yourpage"
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="shop-viber">
                      <i className="fa fa-phone social-icon"></i> Viber
                    </label>
                    <input
                      type="text"
                      id="shop-viber"
                      value={shopFormData.viber}
                      onChange={(e) => handleShopFormChange('viber', e.target.value)}
                      placeholder="Viber number or link"
                    />
                  </div>
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="shop-whatsapp">
                      <i className="fa fa-whatsapp social-icon"></i> WhatsApp
                    </label>
                    <input
                      type="text"
                      id="shop-whatsapp"
                      value={shopFormData.whatsapp}
                      onChange={(e) => handleShopFormChange('whatsapp', e.target.value)}
                      placeholder="WhatsApp number"
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="shop-youtube">
                      <i className="fa fa-youtube-play social-icon"></i> YouTube
                    </label>
                    <input
                      type="url"
                      id="shop-youtube"
                      value={shopFormData.youtube}
                      onChange={(e) => handleShopFormChange('youtube', e.target.value)}
                      placeholder="https://youtube.com/@yourchannel"
                    />
                  </div>
                </div>
              </div>
              
              {/* Section 5: Commercial Register */}
              <div className="form-section">
                <h3>Commercial Register Information</h3>
                
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="shop-commercial-id">
                      Commercial Register ID
                      <span className="field-hint">Registration number</span>
                    </label>
                    <input
                      type="text"
                      id="shop-commercial-id"
                      value={shopFormData.commercial_register_id}
                      onChange={(e) => handleShopFormChange('commercial_register_id', e.target.value)}
                      placeholder="Enter commercial register ID"
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="shop-registration-article">
                      Registration Article (AI)
                      <span className="field-hint">Article d'Immatriculation</span>
                    </label>
                    <input
                      type="text"
                      id="shop-registration-article"
                      value={shopFormData.registration_article}
                      onChange={(e) => handleShopFormChange('registration_article', e.target.value)}
                      placeholder="Enter AI number"
                    />
                  </div>
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="shop-tax-id">
                      Tax ID (NIF)
                      <span className="field-hint">Numéro d'Identification Fiscale</span>
                    </label>
                    <input
                      type="text"
                      id="shop-tax-id"
                      value={shopFormData.tax_id}
                      onChange={(e) => handleShopFormChange('tax_id', e.target.value)}
                      placeholder="Enter NIF number"
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="shop-statistical-id">
                      Statistical ID (NIS)
                      <span className="field-hint">Numéro d'Identification Statistique</span>
                    </label>
                    <input
                      type="text"
                      id="shop-statistical-id"
                      value={shopFormData.statistical_id}
                      onChange={(e) => handleShopFormChange('statistical_id', e.target.value)}
                      placeholder="Enter NIS number"
                    />
                  </div>
                </div>
              </div>
              
              {/* Submit Message */}
              {shopSubmitMessage && (
                <div className={`submit-message ${shopSubmitMessage.type}`}>
                  {shopSubmitMessage.text}
                </div>
              )}
              
              {/* Submit Button */}
              <div className="form-actions">
                <button 
                  type="submit" 
                  className="btn btn-primary"
                  disabled={isSubmittingShop}
                >
                  {isSubmittingShop ? 'Creating Shop...' : 'Create Shop'}
                </button>
              </div>
            </form>
            </div>
          </div>
        )}

        {/* Products Routes - With different content based on exact route */}
        {activeMenuItem === 'products' && (
          <div className="products-page">
            {/* Container 1: Header with back button, title, add and refresh buttons */}
            <div className="products-header-container">
              <div className="header-left-section">
                <button className="back-button" onClick={() => handleMenuNavigation('home')}>
                  <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
                    <line x1="19" y1="12" x2="5" y2="12"></line>
                    <polyline points="12 19 5 12 12 5"></polyline>
                  </svg>
                </button>
                <h2>Products</h2>
              </div>
              <div className="products-actions">
                <button className="add-product-button" onClick={() => handleMenuNavigation('create')}>
                  <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 256 256" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
                    <path d="M228,128a12,12,0,0,1-12,12H140v76a12,12,0,0,1-24,0V140H40a12,12,0,0,1,0-24h76V40a12,12,0,0,1,24,0v76h76A12,12,0,0,1,228,128Z"></path>
                  </svg>
                  Add Product
                </button>
                <button className="refresh-button" onClick={handleRefresh}>
                  <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
                    <polyline points="23 4 23 10 17 10"></polyline>
                    <polyline points="1 20 1 14 7 14"></polyline>
                    <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
                  </svg>
                  Refresh
                </button>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  position: 'relative'
                }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 10px',
                    backgroundColor: autoSyncActive ? 'var(--success-background)' : 'var(--card-background)',
                    color: autoSyncActive ? 'var(--success-text)' : 'var(--text-secondary)',
                    borderRadius: '4px',
                    fontSize: '12px',
                    border: `1px solid ${autoSyncActive ? 'var(--success-border)' : 'var(--border-color)'}`,
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    whiteSpace: 'nowrap'
                  }} onClick={() => setAutoSyncActive(!autoSyncActive)} title={autoSyncActive ? 'Click to disable auto-sync' : 'Click to enable auto-sync'}>
                    <span style={{ fontSize: '14px' }}>{autoSyncActive ? '●' : '○'}</span>
                    <span style={{ fontWeight: '500' }}>
                      Auto-sync {autoSyncActive ? 'ON' : 'OFF'} ({syncInterval.value}{syncInterval.unit})
                      {Object.keys(syncingShops).length > 0 && ` • Syncing ${Object.keys(syncingShops).length}...`}
                      {autoSyncActive && lastAutoSync && ` • ${new Date(lastAutoSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                    </span>
                  </div>
                  <button data-sync-settings style={{
                    background: 'var(--card-background)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '4px',
                    padding: '6px 8px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.2s ease',
                    color: 'var(--text-primary)'
                  }} onClick={(e) => {
                    e.stopPropagation();
                    setShowSyncSettings(!showSyncSettings);
                  }} title="Configure sync interval">
                    <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="16px" width="16px" xmlns="http://www.w3.org/2000/svg">
                      <circle cx="12" cy="12" r="3"></circle>
                      <path d="M12 1v6m0 6v6m8.66-11.66l-5.2 3m-6.92 4l-5.2 3m0-12l5.2 3m6.92 4l5.2 3"></path>
                    </svg>
                  </button>
                  
                  {/* Settings Dropdown */}
                  {showSyncSettings && (
                    <div data-sync-settings style={{
                      position: 'absolute',
                      top: '100%',
                      right: 0,
                      marginTop: '8px',
                      backgroundColor: 'var(--card-background)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      padding: '15px',
                      boxShadow: 'var(--card-shadow)',
                      zIndex: 1000,
                      minWidth: '250px'
                    }}>
                      <div style={{ marginBottom: '12px', fontSize: '13px', fontWeight: '600', color: 'var(--text-primary)' }}>
                        Sync Interval
                      </div>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '12px' }}>
                        <input 
                          type="number" 
                          min="1" 
                          max="999"
                          value={syncInterval.value}
                          onChange={(e) => setSyncInterval({ ...syncInterval, value: parseInt(e.target.value) || 1 })}
                          style={{
                            width: '80px',
                            padding: '6px 10px',
                            border: '1px solid var(--border-color)',
                            borderRadius: '4px',
                            fontSize: '13px',
                            backgroundColor: 'var(--background-primary)',
                            color: 'var(--text-primary)'
                          }}
                        />
                        <select 
                          value={syncInterval.unit}
                          onChange={(e) => setSyncInterval({ ...syncInterval, unit: e.target.value })}
                          style={{
                            padding: '6px 10px',
                            border: '1px solid var(--border-color)',
                            borderRadius: '4px',
                            fontSize: '13px',
                            backgroundColor: 'var(--background-primary)',
                            color: 'var(--text-primary)',
                            cursor: 'pointer'
                          }}
                        >
                          <option value="sec">Seconds</option>
                          <option value="min">Minutes</option>
                        </select>
                      </div>
                      <button 
                        onClick={() => setShowSyncSettings(false)}
                        style={{
                          width: '100%',
                          padding: '6px 12px',
                          backgroundColor: 'var(--primary-color)',
                          color: 'white',
                          border: 'none',
                          borderRadius: '4px',
                          fontSize: '13px',
                          fontWeight: '500',
                          cursor: 'pointer'
                        }}
                      >
                        Apply
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Container 2: Filters, search and display options */}
            <div className="products-filters-container">
              <div className="filter-buttons-container">
                {selectedProducts.length > 0 ? (
                  // Show bulk actions when products are selected
                  <div className="bulk-actions-container">
                    <span className="selected-count">{selectedProducts.length} selected</span>
                    <select 
                      className="bulk-actions-dropdown"
                      onChange={(e) => {
                        if (e.target.value === 'delete') {
                          handleBulkDelete();
                        }
                        e.target.value = ''; // Reset dropdown
                      }}
                      defaultValue=""
                    >
                      <option value="" disabled>Choose action</option>
                      <option value="delete">Delete selected</option>
                    </select>
                  </div>
                ) : (
                  // Show normal filter/sort buttons when no selection
                  <>
                    <button className="filter-button">
                      <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 16 16" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
                        <path d="M1.5 1.5A.5.5 0 0 1 2 1h12a.5.5 0 0 1 .5.5v2a.5.5 0 0 1-.128.334L10 8.692V13.5a.5.5 0 0 1-.342.474l-3 1A.5.5 0 0 1 6 14.5V8.692L1.628 3.834A.5.5 0 0 1 1.5 3.5v-2z"></path>
                      </svg>
                      Filter
                    </button>
                    <button className="sort-button">
                      <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 512 512" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
                        <path d="M304 416h-64a16 16 0 0 0-16 16v32a16 16 0 0 0 16 16h64a16 16 0 0 0 16-16v-32a16 16 0 0 0-16-16zM16 160h48v304a16 16 0 0 0 16 16h32a16 16 0 0 0 16-16V160h48c14.21 0 21.38-17.24 11.31-27.31l-80-96a16 16 0 0 0-22.62 0l-80 96C-5.35 142.74 1.77 160 16 160zm416 0H240a16 16 0 0 0-16 16v32a16 16 0 0 0 16 16h192a16 16 0 0 0 16-16v-32a16 16 0 0 0-16-16z"></path>
                      </svg>
                      Sort
                    </button>
                  </>
                )}
              </div>
              <div className="search-container">
                <input type="text" placeholder="Search products..." className="search-input" />
                <button className="search-button">
                  <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1.2em" width="1.2em" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                  </svg>
                  Search
                </button>
              </div>
              <div className="rows-dropdown">
                <select 
                  value={rowsPerPage} 
                  onChange={(e) => {
                    setRowsPerPage(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                >
                  <option value={10}>10 rows</option>
                  <option value={25}>25 rows</option>
                  <option value={50}>50 rows</option>
                  <option value={100}>100 rows</option>
                </select>
              </div>
            </div>

            {/* Container 3: Products table */}
            <div className="products-list-container">
              <table className="products-table" aria-label="Products">
                <thead>
                  <tr>
                    <th className="checkbox-column">
                      <input 
                        type="checkbox" 
                        aria-label="Select all products"
                        checked={selectAll}
                        onChange={handleSelectAll}
                      />
                    </th>
                    <th className="spacer-column"></th>
                    <th className="tracking-column">Tracking ID</th>
                    <th className="name-column">Name</th>
                    <th className="price-column">Price</th>
                    <th className="fulfilled-column">Fulfilled by</th>
                    <th className="confirmation-column">Confirmation</th>
                    <th className="ready-column">Ready</th>
                    <th className="processing-column">Processing</th>
                    <th className="delivering-column">Delivering</th>
                    <th className="returning-column">Returning</th>
                    <th className="delivered-column">Delivered</th>
                    <th className="returned-column">Returned</th>
                    <th className="actions-column">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoadingProducts ? (
                    <tr>
                      <td colSpan="14" className="no-data-message">
                        <div className="empty-products">
                          <p style={{ marginTop: '15px', color: 'var(--text-secondary)' }}>Loading products...</p>
                        </div>
                      </td>
                    </tr>
                  ) : productsError ? (
                    <tr>
                      <td colSpan="14" className="no-data-message">
                        <div className="empty-products">
                          <p style={{ marginTop: '15px', color: 'var(--text-error)' }}>Error: {productsError}</p>
                        </div>
                      </td>
                    </tr>
                  ) : products.length === 0 ? (
                    <tr>
                      <td colSpan="14" className="no-data-message">
                        <div className="empty-products">
                          <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 512 512" height="3em" width="3em" xmlns="http://www.w3.org/2000/svg" style={{ opacity: 0.5 }}>
                            <path d="M454.65 169.4A31.82 31.82 0 00432 160h-64v-16a112 112 0 00-224 0v16H80a32 32 0 00-32 32v216c0 17.66 14.34 32 32 32h352c17.66 0 32-14.34 32-32V192a32 32 0 00-9.35-22.6zM176 144a80 80 0 01160 0v16H176zm192 48a8 8 0 018 8v24a8 8 0 01-8 8h-32a8 8 0 01-8-8v-24a8 8 0 018-8z"></path>
                          </svg>
                          <p style={{ marginTop: '15px', color: 'var(--text-secondary)' }}>No products found</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    (() => {
                      // Calculate paginated products
                      const startIndex = (currentPage - 1) * rowsPerPage;
                      const endIndex = startIndex + rowsPerPage;
                      const paginatedProducts = products.slice(startIndex, endIndex);
                      
                      return paginatedProducts.map((product) => (
                        <tr key={product.id}>
                          <td className="checkbox-column">
                            <input 
                              type="checkbox" 
                              aria-label={`Select ${product.name}`}
                              checked={selectedProducts.includes(product.id)}
                              onChange={(e) => handleProductSelect(product.id, e.target.checked)}
                            />
                          </td>
                        <td className="spacer-column"></td>
                        <td className="tracking-column">{product.id}</td>
                        <td className="name-column">{product.name}</td>
                        <td className="price-column">${parseFloat(product.selling_price).toFixed(2)}</td>
                        <td className="fulfilled-column">{product.fulfillment_type || 'Seller'}</td>
                        <td className="confirmation-column">{product.confirmation_type || 'Seller'}</td>
                        <td className="ready-column">{product.inventory_quantity || 0}</td>
                        <td className="processing-column">0</td>
                        <td className="delivering-column">0</td>
                        <td className="returning-column">0</td>
                        <td className="delivered-column">0</td>
                        <td className="returned-column">0</td>
                        <td className="actions-column">
                          <div className="product-actions-menu">
                            <button 
                              className="menu-trigger-button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleProductMenu(product.id);
                              }}
                              aria-label={`Actions for ${product.name}`}
                            >
                              <i className="fa fa-ellipsis-v"></i>
                            </button>
                            
                            {openMenuProductId === product.id && (
                              <div className="dropdown-menu">
                                <button 
                                  className="dropdown-item view-item"
                                  onClick={() => handleViewProduct(product.id)}
                                >
                                  <i className="fa fa-eye"></i>
                                  <span>View Details</span>
                                </button>
                                <button 
                                  className="dropdown-item edit-item"
                                  onClick={() => handleEditProduct(product.id)}
                                >
                                  <i className="fa fa-edit"></i>
                                  <span>Edit Product</span>
                                </button>
                                <button 
                                  className="dropdown-item delete-item"
                                  onClick={() => handleDeleteProduct(product.id, product.name)}
                                >
                                  <i className="fa fa-trash"></i>
                                  <span>Delete</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                      ));
                    })()
                  )}
                </tbody>
              </table>
            </div>

            {/* Container 4: Pagination */}
            <div className="products-pagination-container">
              <button 
                className="pagination-button prev-button" 
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
              >
                Previous
              </button>
              
              <div className="pagination-numbers">
                {(() => {
                  const totalPages = Math.ceil(totalProducts / rowsPerPage);
                  const pages = [];
                  const maxPagesToShow = 5;
                  
                  let startPage = Math.max(1, currentPage - Math.floor(maxPagesToShow / 2));
                  let endPage = Math.min(totalPages, startPage + maxPagesToShow - 1);
                  
                  if (endPage - startPage < maxPagesToShow - 1) {
                    startPage = Math.max(1, endPage - maxPagesToShow + 1);
                  }
                  
                  // First page
                  if (startPage > 1) {
                    pages.push(
                      <button 
                        key={1}
                        className="pagination-number" 
                        onClick={() => setCurrentPage(1)}
                      >
                        1
                      </button>
                    );
                    if (startPage > 2) {
                      pages.push(<span key="dots1" className="pagination-dots">...</span>);
                    }
                  }
                  
                  // Page numbers
                  for (let i = startPage; i <= endPage; i++) {
                    pages.push(
                      <button 
                        key={i}
                        className={`pagination-number ${currentPage === i ? 'active' : ''}`}
                        onClick={() => setCurrentPage(i)}
                      >
                        {i}
                      </button>
                    );
                  }
                  
                  // Last page
                  if (endPage < totalPages) {
                    if (endPage < totalPages - 1) {
                      pages.push(<span key="dots2" className="pagination-dots">...</span>);
                    }
                    pages.push(
                      <button 
                        key={totalPages}
                        className="pagination-number" 
                        onClick={() => setCurrentPage(totalPages)}
                      >
                        {totalPages}
                      </button>
                    );
                  }
                  
                  return pages;
                })()}
              </div>
              
              <button 
                className="pagination-button next-button" 
                onClick={() => setCurrentPage(prev => Math.min(Math.ceil(totalProducts / rowsPerPage), prev + 1))}
                disabled={currentPage >= Math.ceil(totalProducts / rowsPerPage)}
              >
                Next
              </button>
            </div>
          </div>
        )}
        </main>
      </div>
      
      {/* Footer placeholder for future implementation */}
      <footer className="main-footer">
        {/* Footer content will go here */}
      </footer>
      
      {/* SKU Conflict Resolution Modal */}
      {showConflictModal && (
        <div className="modal-overlay" onClick={() => setShowConflictModal(false)}>
          <div className="product-view-modal" style={{maxWidth: '800px'}} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>
                <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1.2em" width="1.2em" style={{verticalAlign: 'middle', marginRight: '8px'}}>
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                  <line x1="12" y1="9" x2="12" y2="13"></line>
                  <line x1="12" y1="17" x2="12.01" y2="17"></line>
                </svg>
                SKU Conflicts Detected
              </h2>
              <button className="close-btn" onClick={() => setShowConflictModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <p style={{marginBottom: '20px', color: 'var(--warning-text)'}}>
                The following products in Shopify have the same SKU as existing products in your portal. 
                Please choose how to handle each conflict:
              </p>
              
              {skuConflicts.map((conflict, index) => (
                <div key={index} style={{
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  padding: '15px',
                  marginBottom: '15px',
                  backgroundColor: 'var(--background-secondary)'
                }}>
                  <div style={{marginBottom: '10px', fontWeight: 'bold', color: 'var(--highlight-color)'}}>
                    SKU: {conflict.sku}
                  </div>
                  
                  <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '15px'}}>
                    {/* Local Product */}
                    <div style={{padding: '10px', border: '1px solid var(--border-color)', borderRadius: '6px'}}>
                      <div style={{fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '5px', display: 'flex', alignItems: 'center', gap: '5px'}}>
                        <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em">
                          <line x1="16.5" y1="9.4" x2="7.5" y2="4.21"></line>
                          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                          <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                          <line x1="12" y1="22.08" x2="12" y2="12"></line>
                        </svg>
                        Your Portal Product
                      </div>
                      <div style={{fontWeight: '500'}}>{conflict.localProduct.name}</div>
                      <div style={{fontSize: '14px', color: 'var(--text-secondary)'}}>
                        Price: ${conflict.localProduct.price}
                      </div>
                    </div>
                    
                    {/* Shopify Product */}
                    <div style={{padding: '10px', border: '1px solid var(--border-color)', borderRadius: '6px'}}>
                      <div style={{fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '5px', display: 'flex', alignItems: 'center', gap: '5px'}}>
                        <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em">
                          <circle cx="9" cy="21" r="1"></circle>
                          <circle cx="20" cy="21" r="1"></circle>
                          <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                        </svg>
                        Shopify Product
                      </div>
                      <div style={{fontWeight: '500'}}>{conflict.shopifyProduct.name}</div>
                      <div style={{fontSize: '14px', color: 'var(--text-secondary)'}}>
                        Price: ${conflict.shopifyProduct.price} • {conflict.shopifyProduct.images} images
                      </div>
                    </div>
                  </div>
                  
                  {/* Resolution Options */}
                  <div style={{display: 'flex', gap: '10px', flexWrap: 'wrap'}}>
                    <button
                      className={`btn-sm ${conflictResolutions[conflict.sku] === 'merge' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setConflictResolutions(prev => ({ ...prev, [conflict.sku]: 'merge' }))}
                    >
                      <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em">
                        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
                      </svg>
                      Merge (Update portal with Shopify data)
                    </button>
                    <button
                      className={`btn-sm ${conflictResolutions[conflict.sku] === 'keep_both' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setConflictResolutions(prev => ({ ...prev, [conflict.sku]: 'keep_both' }))}
                    >
                      <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em">
                        <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path>
                        <rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect>
                      </svg>
                      Keep Both (Create separate products)
                    </button>
                    <button
                      className={`btn-sm ${conflictResolutions[conflict.sku] === 'skip' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setConflictResolutions(prev => ({ ...prev, [conflict.sku]: 'skip' }))}
                    >
                      <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em">
                        <polygon points="19 20 9 12 19 4 19 20"></polygon>
                        <line x1="5" y1="19" x2="5" y2="5"></line>
                      </svg>
                      Skip (Don't import from Shopify)
                    </button>
                  </div>
                  
                  {conflictResolutions[conflict.sku] && (
                    <div style={{marginTop: '10px', padding: '8px', backgroundColor: 'var(--success-background)', borderRadius: '4px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px'}}>
                      <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em">
                        <polyline points="20 6 9 17 4 12"></polyline>
                      </svg>
                      <span>
                        <strong>Choice:</strong> {
                          conflictResolutions[conflict.sku] === 'merge' ? 'Will merge and update with Shopify data' :
                          conflictResolutions[conflict.sku] === 'keep_both' ? 'Will create new product from Shopify' :
                          'Will skip this Shopify product'
                        }
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="modal-footer" style={{display: 'flex', justifyContent: 'space-between', gap: '10px'}}>
              <button className="btn-secondary" onClick={() => setShowConflictModal(false)}>
                Cancel
              </button>
              <button 
                className="btn-primary"
                disabled={Object.keys(conflictResolutions).length !== skuConflicts.length}
                onClick={() => {
                  setShowConflictModal(false);
                  performSync(pendingSyncShopId, conflictResolutions);
                }}
              >
                {Object.keys(conflictResolutions).length !== skuConflicts.length 
                  ? `Choose resolution for all ${skuConflicts.length} conflicts` 
                  : 'Proceed with Sync'}
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Product View Modal */}
      {viewModalOpen && (
        <div className="modal-overlay" onClick={closeViewModal}>
          <div className="product-view-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Product Details</h2>
              <button className="close-modal-btn" onClick={closeViewModal}>
                <i className="fa fa-times"></i>
              </button>
            </div>
            
            <div className="modal-body">
              {loadingProductDetails ? (
                <div className="loading-container">
                  <div className="spinner"></div>
                  <p>Loading product details...</p>
                </div>
              ) : selectedProduct ? (
                <div className="product-details-content">
                  {/* Images Section - Always show */}
                  <div className="product-images-section">
                    <div className="main-image">
                      {selectedProduct.images && selectedProduct.images.length > 0 ? (
                        <img 
                          src={getSecureImageUrl(selectedMainImage || selectedProduct.images[0].image_url)} 
                          alt={selectedProduct.name}
                          onError={(e) => {
                            e.target.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="400" height="400"%3E%3Crect fill="%23ddd" width="400" height="400"/%3E%3Ctext fill="%23999" font-size="18" x="50%25" y="50%25" text-anchor="middle" dy=".3em"%3ENo Image%3C/text%3E%3C/svg%3E';
                          }}
                        />
                      ) : (
                        <img 
                          src='data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="400" height="400"%3E%3Crect fill="%23ddd" width="400" height="400"/%3E%3Ctext fill="%23999" font-size="18" x="50%25" y="50%25" text-anchor="middle" dy=".3em"%3ENo Image Available%3C/text%3E%3C/svg%3E'
                          alt="No image available"
                        />
                      )}
                    </div>
                    {selectedProduct.images && selectedProduct.images.length > 1 && (
                      <div className="thumbnail-images">
                        {selectedProduct.images.map((img, index) => (
                          <img 
                            key={img.id}
                            src={getSecureImageUrl(img.image_url)}
                            alt={`${selectedProduct.name} - ${index + 1}`}
                            className={`${img.is_primary ? 'primary' : ''} ${selectedMainImage === img.image_url ? 'active' : ''}`}
                            onClick={() => handleThumbnailClick(img.image_url)}
                            onError={(e) => {
                              e.target.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="80" height="80"%3E%3Crect fill="%23ddd" width="80" height="80"/%3E%3C/svg%3E';
                            }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                  
                  {/* Product Information */}
                  <div className="product-info-section">
                    <div className="info-row">
                      <label>Product ID:</label>
                      <span className="product-id">{selectedProduct.id}</span>
                    </div>
                    
                    <div className="info-row">
                      <label>Name:</label>
                      <span className="product-name">{selectedProduct.name}</span>
                    </div>
                    
                    {selectedProduct.description && (
                      <div className="info-row description-row">
                        <label>Description:</label>
                        <div 
                          className="product-description" 
                          dangerouslySetInnerHTML={{ __html: selectedProduct.description }}
                        />
                      </div>
                    )}
                    
                    <div className="info-grid">
                      <div className="info-row">
                        <label>SKU:</label>
                        <span>{selectedProduct.sku || 'N/A'}</span>
                      </div>
                      
                      <div className="info-row">
                        <label>Category:</label>
                        <span>{selectedProduct.category_name || 'N/A'}</span>
                      </div>
                      
                      <div className="info-row">
                        <label>Shop:</label>
                        <span>{selectedProduct.shop_name || 'N/A'}</span>
                      </div>
                      
                      <div className="info-row">
                        <label>Size:</label>
                        <span>{selectedProduct.size || 'N/A'}</span>
                      </div>
                      
                      <div className="info-row">
                        <label>Weight:</label>
                        <span>{selectedProduct.weight_grams ? `${selectedProduct.weight_grams}g` : 'N/A'}</span>
                      </div>
                      
                      <div className="info-row">
                        <label>Purchasing Price:</label>
                        <span className="price">${parseFloat(selectedProduct.purchasing_price).toFixed(2)}</span>
                      </div>
                      
                      <div className="info-row">
                        <label>Selling Price:</label>
                        <span className="price selling-price">${parseFloat(selectedProduct.selling_price).toFixed(2)}</span>
                      </div>
                      
                      <div className="info-row">
                        <label>Status:</label>
                        <span className={`status-badge ${selectedProduct.status}`}>
                          {selectedProduct.status}
                        </span>
                      </div>
                    </div>
                    
                    {(selectedProduct.creative_link || selectedProduct.landing_page_link) && (
                      <div className="links-section">
                        <h3>Links</h3>
                        {selectedProduct.creative_link && (
                          <div className="info-row">
                            <label>Creative Link:</label>
                            <a href={selectedProduct.creative_link} target="_blank" rel="noopener noreferrer">
                              {selectedProduct.creative_link}
                            </a>
                          </div>
                        )}
                        {selectedProduct.landing_page_link && (
                          <div className="info-row">
                            <label>Landing Page:</label>
                            <a href={selectedProduct.landing_page_link} target="_blank" rel="noopener noreferrer">
                              {selectedProduct.landing_page_link}
                            </a>
                          </div>
                        )}
                      </div>
                    )}
                    
                    <div className="timestamps-section">
                      <div className="info-row">
                        <label>Created:</label>
                        <span>{new Date(selectedProduct.created_at).toLocaleString()}</span>
                      </div>
                      <div className="info-row">
                        <label>Last Updated:</label>
                        <span>{new Date(selectedProduct.updated_at).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="error-message">
                  <p>Failed to load product details</p>
                </div>
              )}
            </div>
            
            <div className="modal-footer">
              <button className="btn-secondary" onClick={closeViewModal}>Close</button>
              <button 
                className="btn-primary" 
                onClick={() => {
                  closeViewModal();
                  handleEditProduct(selectedProduct.id);
                }}
              >
                Edit Product
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shopify Connection Modal */}
      <ShopifyConnectionModal
        isOpen={showShopifyModal}
        onClose={() => setShowShopifyModal(false)}
        shopId={selectedShop}
        onSuccess={(data) => {
          console.log('Shopify connected:', data);
          setShopifyConnection(data.connection);
          // Show success message
          alert('Shopify store connected successfully!');
          // Optionally refresh shop data or connection status
        }}
      />
    </>
  );
}

SellerDashboard.propTypes = {
  data: PropTypes.object
};

export default SellerDashboard;
