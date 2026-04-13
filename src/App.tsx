import { useState, useEffect, FormEvent, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Phone, 
  Globe, 
  Share2, 
  Bookmark, 
  CheckCircle2, 
  Star, 
  MapPin, 
  Mail, 
  Navigation,
  PartyPopper,
  Calendar,
  Clock,
  Users,
  Send,
  Loader2,
  ShoppingBag,
  Plus,
  Minus,
  X,
  Trash2,
  UtensilsCrossed,
  Facebook,
  Instagram,
  Twitter,
  Camera,
  ChevronRight,
  Cake,
  Leaf,
  Coffee
} from 'lucide-react';

interface MenuItem {
  name: string;
  price: string;
  description: string;
  image: string;
}

interface MenuCategory {
  id: number;
  category: string;
  items: MenuItem[];
}

interface CafeInfo {
  name: string;
  rating: number;
  reviews: number;
  categories: string;
  location: string;
  address: string;
  phone: string;
  website: string;
  email: string;
  about: string;
  offer_title: string;
  offer_validity: string;
}

interface CartItem extends MenuItem {
  quantity: number;
}

export default function App() {
  const [info, setInfo] = useState<CafeInfo | null>(null);
  const [menu, setMenu] = useState<MenuCategory[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Cart State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [tableNumber, setTableNumber] = useState('');
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [currentOrderId, setCurrentOrderId] = useState<number | null>(null);
  const [orderStatus, setOrderStatus] = useState<string>('pending');

  // Reservation Form State
  const [resName, setResName] = useState('');
  const [resDate, setResDate] = useState('');
  const [resTime, setResTime] = useState('');
  const [resGuests, setResGuests] = useState(2);
  const [resSubmitting, setResSubmitting] = useState(false);
  const [resSuccess, setResSuccess] = useState(false);

  // Lightbox State
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const galleryImages = [
    { src: 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=800&q=80', alt: 'Café Interior' },
    { src: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=80', alt: 'Signature Coffee' },
    { src: 'https://images.unsplash.com/photo-1550617931-e17a7b70dce2?auto=format&fit=crop&w=800&q=80', alt: 'Fresh Pastries' },
    { src: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=800&q=80', alt: 'Chocolate Cakes' },
    { src: 'https://images.unsplash.com/photo-1482049016688-2d3e1b311543?auto=format&fit=crop&w=800&q=80', alt: 'Breakfast Specials' }
  ];

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const table = params.get('table');
    if (table) setTableNumber(table);

    const fetchData = async () => {
      try {
        const [infoRes, menuRes] = await Promise.all([
          fetch('/api/cafe-info'),
          fetch('/api/menu')
        ]);
        const infoData = await infoRes.json();
        const menuData = await menuRes.json();
        setInfo(infoData);
        setMenu(menuData);
      } catch (err) {
        console.error("Failed to fetch data:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  useEffect(() => {
    if (!currentOrderId) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}`);

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'subscribe', orderId: currentOrderId }));
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'status_update' && data.orderId === currentOrderId) {
          setOrderStatus(data.status);
        }
      } catch (err) {
        console.error("WS Message Error:", err);
      }
    };

    return () => ws.close();
  }, [currentOrderId]);

  const addToCart = (item: MenuItem) => {
    setCart(prev => {
      const existing = prev.find(i => i.name === item.name);
      if (existing) {
        return prev.map(i => i.name === item.name ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, { ...item, quantity: 1 }];
    });
    setIsCartOpen(true);
  };

  const removeFromCart = (name: string) => {
    setCart(prev => prev.filter(i => i.name !== name));
  };

  const updateQuantity = (name: string, delta: number) => {
    setCart(prev => prev.map(i => {
      if (i.name === name) {
        const newQty = Math.max(1, i.quantity + delta);
        return { ...i, quantity: newQty };
      }
      return i;
    }));
  };

  const cartTotal = useMemo(() => {
    return cart.reduce((sum, item) => {
      const price = parseInt(item.price.replace('₹', ''));
      return sum + (price * item.quantity);
    }, 0);
  }, [cart]);

  const handleOrder = async () => {
    if (!tableNumber) return alert("Please enter your table number");
    setOrderSubmitting(true);
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tableNumber,
          items: cart,
          totalPrice: `₹${cartTotal}`
        })
      });
      const data = await response.json();
      if (response.ok) {
        setOrderSuccess(true);
        setCurrentOrderId(data.orderId);
        setOrderStatus('pending');
        setCart([]);
        setTableNumber('');
        // We don't close the cart immediately if they want to track
      }
    } catch (err) {
      console.error("Order Error:", err);
      alert("Failed to place order. Please try again.");
    } finally {
      setOrderSubmitting(false);
    }
  };

  const handleReservation = async (e: FormEvent) => {
    e.preventDefault();
    setResSubmitting(true);
    try {
      const response = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: resName,
          date: resDate,
          time: resTime,
          guests: resGuests
        })
      });
      if (response.ok) {
        setResSuccess(true);
        setResName('');
        setResDate('');
        setResTime('');
        setResGuests(2);
        setTimeout(() => setResSuccess(false), 5000);
      }
    } catch (err) {
      console.error("Reservation Error:", err);
      alert("Failed to book reservation. Please try again.");
    } finally {
      setResSubmitting(false);
    }
  };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-cafe-bg relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-cafe-orange-light/40 via-transparent to-transparent opacity-50"></div>
      <div className="flex flex-col items-center gap-4 relative z-10 glass p-8 rounded-3xl animate-float border border-cafe-orange/10">
        <Loader2 className="w-12 h-12 text-cafe-orange animate-spin" />
        <p className="text-cafe-orange-dark font-serif italic text-lg">Brewing your experience...</p>
      </div>
    </div>
  );

  if (!info) return <div className="p-10 text-center">Failed to load cafe information.</div>;

  const categoriesArray = info.categories.split(',').map(c => c.trim());

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Image Lightbox Modal */}
      <AnimatePresence>
        {selectedImage && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] glass-dark bg-black/80 flex items-center justify-center p-4 md:p-12"
            onClick={() => setSelectedImage(null)}
          >
            <button 
              className="absolute top-6 right-6 text-white/70 hover:text-white transition-colors p-2"
              onClick={() => setSelectedImage(null)}
            >
              <X className="w-8 h-8" />
            </button>
            <motion.img 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              src={selectedImage} 
              className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
              referrerPolicy="no-referrer"
              onClick={(e) => e.stopPropagation()}
            />
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-2 overflow-x-auto max-w-full px-4 pb-2">
              {galleryImages.map((img, i) => (
                <img 
                  key={i}
                  src={img.src}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedImage(img.src);
                  }}
                  className={`w-16 h-16 object-cover rounded-lg cursor-pointer transition-all border-2 ${selectedImage === img.src ? 'border-cafe-orange scale-110' : 'border-transparent opacity-50 hover:opacity-100'}`}
                  referrerPolicy="no-referrer"
                />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Navigation Bar */}
      <nav className="glass-dark text-white py-4 px-4 md:px-8 flex items-center justify-between sticky top-0 z-50 transition-all duration-300">
        <div className="flex items-center gap-2">
          <span className="text-xl font-bold italic tracking-tighter">local<span className="text-cafe-orange">spot</span></span>
        </div>
        <div className="hidden md:flex items-center gap-4 text-xs font-medium text-gray-300">
          <a href="#" className="hover:text-white transition-colors">Home</a>
          <ChevronRight className="w-3 h-3" />
          <a href="/admin" className="hover:text-white transition-colors">Admin</a>
          <ChevronRight className="w-3 h-3" />
          <span className="text-white font-bold">{info.name}</span>
        </div>
      </nav>

      {/* Simplified Hero Section with Food & Cafe Pics */}
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 py-6 md:px-8">
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl md:text-4xl font-serif font-bold text-gray-900">{info.name}</h1>
              <p className="text-cafe-muted text-sm font-medium mt-1">
                {categoriesArray.join(' · ')} — {info.location}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1 text-cafe-orange font-bold">
                <Star className="w-5 h-5 fill-current" />
                <span className="text-lg">{info.rating}</span>
                <span className="text-gray-400 text-sm font-normal">({info.reviews} reviews)</span>
              </div>
              <button className="bg-cafe-orange text-white px-6 py-2 rounded-xl font-bold shadow-lg shadow-cafe-orange/20 hover:scale-105 transition-transform">
                Order Now
              </button>
            </div>
          </div>

          {/* Simple Gallery Grid */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 h-[200px] md:h-[250px]">
            {galleryImages.map((img, i) => (
              <motion.div 
                key={i}
                whileHover={{ scale: 1.02 }}
                className={`relative overflow-hidden rounded-2xl cursor-pointer ${i === 0 ? 'col-span-2 md:col-span-2' : ''}`}
                onClick={() => setSelectedImage(img.src)}
              >
                <img 
                  src={img.src} 
                  alt={img.alt} 
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 bg-black/10 hover:bg-black/0 transition-colors" />
                <div className="absolute bottom-3 left-3">
                  <span className="bg-white/90 backdrop-blur-sm text-[10px] font-bold px-2 py-1 rounded-lg shadow-sm uppercase tracking-wider">
                    {img.alt}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8 md:px-8 relative z-10">
        
        {/* Floating Cart Button */}
      <motion.button 
        whileHover={{ scale: 1.05, y: -5 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsCartOpen(true)}
        className="fixed bottom-8 right-8 z-40 bg-gradient-to-r from-cafe-orange to-cafe-orange-dark text-white p-4 rounded-full shadow-[0_8px_30px_rgb(217,119,6,0.4)] flex items-center gap-3 border border-white/20"
      >
        <div className="relative">
          <ShoppingBag className="w-6 h-6" />
          {cart.length > 0 && (
            <span className="absolute -top-2 -right-2 bg-white text-cafe-orange text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center border-2 border-cafe-orange">
              {cart.reduce((s, i) => s + i.quantity, 0)}
            </span>
          )}
        </div>
        <span className="font-bold pr-2">Order Now</span>
      </motion.button>

      {/* Cart Drawer Overlay */}
      <AnimatePresence>
        {isCartOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCartOpen(false)}
              className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50"
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 h-full w-full max-w-md glass z-50 flex flex-col border-l border-white/40"
            >
              <div className="p-6 border-b border-cafe-border flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <UtensilsCrossed className="w-6 h-6 text-cafe-orange" />
                  <h2 className="text-xl font-bold font-serif">Your Order</h2>
                </div>
                <button onClick={() => setIsCartOpen(false)} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {cart.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-50">
                    <ShoppingBag className="w-16 h-16 text-cafe-muted" />
                    <p className="font-serif italic">Your cart is empty.<br/>Add some delicious items!</p>
                  </div>
                ) : (
                  cart.map((item) => (
                    <div key={item.name} className="flex gap-4 items-center">
                      <img src={item.image} className="w-16 h-16 rounded-xl object-cover" referrerPolicy="no-referrer" />
                      <div className="flex-1">
                        <h4 className="font-bold text-sm">{item.name}</h4>
                        <p className="text-cafe-orange font-bold text-xs">{item.price}</p>
                      </div>
                      <div className="flex items-center gap-3 bg-gray-50 rounded-lg p-1">
                        <button onClick={() => updateQuantity(item.name, -1)} className="p-1 hover:bg-white rounded shadow-sm transition-all">
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-sm font-bold w-4 text-center">{item.quantity}</span>
                        <button onClick={() => updateQuantity(item.name, 1)} className="p-1 hover:bg-white rounded shadow-sm transition-all">
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <button onClick={() => removeFromCart(item.name)} className="text-red-400 hover:text-red-600 transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              {cart.length > 0 && (
                <div className="p-6 border-t border-cafe-border bg-gray-50 space-y-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-cafe-muted">Table Number</label>
                    <input 
                      type="text" 
                      value={tableNumber}
                      onChange={(e) => setTableNumber(e.target.value)}
                      placeholder="e.g. 12"
                      className="w-full px-4 py-3 bg-white border border-cafe-border rounded-xl focus:ring-2 focus:ring-cafe-orange/20 outline-none transition-all font-bold text-center text-xl"
                    />
                  </div>
                  
                  <div className="flex justify-between items-center text-lg">
                    <span className="font-serif italic text-cafe-muted">Total Amount</span>
                    <span className="font-bold text-2xl text-cafe-orange">₹{cartTotal}</span>
                  </div>

                  <button 
                    onClick={handleOrder}
                    disabled={orderSubmitting || orderSuccess}
                    className="btn-primary w-full py-4 text-lg shadow-lg shadow-cafe-orange/20"
                  >
                    {orderSubmitting ? <Loader2 className="w-6 h-6 animate-spin" /> : orderSuccess ? <CheckCircle2 className="w-6 h-6" /> : 'Place Order Now'}
                    {orderSubmitting ? 'Sending to Kitchen...' : orderSuccess ? 'Order Placed!' : 'Place Order Now'}
                  </button>
                  
                  {orderSuccess && (
                    <div className="space-y-4 pt-4 border-t border-cafe-border">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-serif italic text-cafe-muted">Order Status</span>
                        <span className="bg-cafe-orange text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-widest animate-pulse">
                          {orderStatus}
                        </span>
                      </div>
                      
                      <div className="flex justify-between gap-2">
                        {['pending', 'preparing', 'ready', 'delivered'].map((s, i) => (
                          <div key={s} className="flex-1 flex flex-col items-center gap-2">
                            <div className={`w-2 h-2 rounded-full ${
                              ['pending', 'preparing', 'ready', 'delivered'].indexOf(orderStatus) >= i 
                                ? 'bg-cafe-orange shadow-[0_0_8px_rgba(217,119,6,0.5)]' 
                                : 'bg-gray-200'
                            }`} />
                            <span className="text-[8px] uppercase font-bold text-cafe-muted">{s}</span>
                          </div>
                        ))}
                      </div>

                      <p className="text-center text-green-600 text-sm font-medium">
                        {orderStatus === 'pending' && "Your order is received!"}
                        {orderStatus === 'preparing' && "Chef is working on your meal!"}
                        {orderStatus === 'ready' && "Your order is ready to be served!"}
                        {orderStatus === 'delivered' && "Enjoy your meal!"}
                      </p>

                      <button 
                        onClick={() => {
                          setOrderSuccess(false);
                          setCurrentOrderId(null);
                          setIsCartOpen(false);
                        }}
                        className="w-full py-2 text-xs font-bold text-cafe-muted hover:text-cafe-orange transition-colors"
                      >
                        Close Tracking
                      </button>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Header Card (Simplified) */}
          <div className="card p-6 md:p-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
              <div className="flex items-center gap-4">
                <div className="text-6xl font-bold text-[#2D241E]">{info.rating}</div>
                <div>
                  <div className="flex text-cafe-orange mb-1">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className="w-5 h-5 fill-current" />
                    ))}
                  </div>
                  <div className="text-cafe-muted text-sm font-medium">{info.reviews} reviews</div>
                </div>
              </div>

              <div className="space-y-2">
                {[
                  { stars: 5, count: 100, width: '80%' },
                  { stars: 4, count: 19, width: '20%' },
                  { stars: 3, count: 6, width: '10%' },
                  { stars: 2, count: 2, width: '5%' },
                  { stars: 1, count: 1, width: '2%' },
                ].map((row) => (
                  <div key={row.stars} className="flex items-center gap-3 text-xs text-cafe-muted font-bold">
                    <span className="w-4">{row.stars}★</span>
                    <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-cafe-orange" style={{ width: row.width }} />
                    </div>
                    <span className="w-8 text-right text-gray-400">{row.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Offer Banner */}
          <div className="bg-orange-50 border border-orange-100 rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-white rounded-xl shadow-sm flex items-center justify-center shrink-0">
                <PartyPopper className="w-6 h-6 text-cafe-orange" />
              </div>
              <div>
                <h3 className="font-bold text-lg text-cafe-orange">{info.offer_title}</h3>
                <p className="text-sm text-orange-800/70">{info.offer_validity}</p>
              </div>
            </div>
            <button className="bg-cafe-orange text-white px-6 py-2.5 rounded-xl font-bold whitespace-nowrap">
              Claim Offer
            </button>
          </div>

          {/* About Section */}
          <div className="card p-8">
            <h2 className="text-xs font-bold tracking-widest text-cafe-muted uppercase mb-6">About this business</h2>
            <p className="text-cafe-text leading-relaxed text-lg">
              {info.about}
            </p>
          </div>

          {/* Menu Section */}
          <div className="space-y-6">
            <h2 className="text-2xl font-bold font-serif px-2">Our Curated Menu</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {menu.map((category) => (
                <div key={category.id} className="space-y-4">
                  <h3 className="text-lg font-bold text-cafe-orange border-b border-cafe-border pb-2 px-2">
                    {category.category}
                  </h3>
                  <div className="space-y-4">
                    {category.items.map((item, idx) => (
                      <div key={idx} className="card p-4 flex gap-4 hover:shadow-md transition-shadow group">
                        <img 
                          src={item.image} 
                          alt={item.name} 
                          className="w-20 h-20 rounded-xl object-cover shrink-0"
                          referrerPolicy="no-referrer"
                        />
                        <div className="flex-1">
                          <div className="flex justify-between items-start mb-1">
                            <h4 className="font-bold text-sm md:text-base">{item.name}</h4>
                            <span className="text-cafe-orange font-bold text-sm">{item.price}</span>
                          </div>
                          <p className="text-xs text-cafe-muted line-clamp-2 leading-relaxed mb-3">
                            {item.description}
                          </p>
                          <button 
                            onClick={() => addToCart(item)}
                            className="bg-cafe-orange/10 text-cafe-orange text-[10px] font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 hover:bg-cafe-orange hover:text-white transition-all"
                          >
                            <Plus className="w-3 h-3" /> Add to Order
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Reservation Section */}
          <div className="card p-8 bg-cafe-orange/5 border-cafe-orange/20">
            <div className="flex items-center gap-4 mb-8">
              <div className="w-12 h-12 bg-cafe-orange text-white rounded-2xl flex items-center justify-center shadow-lg shadow-cafe-orange/20">
                <Calendar className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-2xl font-bold font-serif">Book a Table</h2>
                <p className="text-sm text-cafe-muted">Reserve your spot for a perfect coffee date</p>
              </div>
            </div>

            <form onSubmit={handleReservation} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-cafe-muted">Your Name</label>
                  <div className="relative">
                    <Users className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-cafe-muted" />
                    <input 
                      type="text" 
                      required
                      value={resName}
                      onChange={(e) => setResName(e.target.value)}
                      placeholder="Enter your name"
                      className="w-full pl-12 pr-4 py-3.5 bg-white border border-cafe-border rounded-xl focus:ring-2 focus:ring-cafe-orange/20 outline-none transition-all"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-cafe-muted">Number of Guests</label>
                  <div className="relative">
                    <Users className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-cafe-muted" />
                    <select 
                      value={resGuests}
                      onChange={(e) => setResGuests(parseInt(e.target.value))}
                      className="w-full pl-12 pr-4 py-3.5 bg-white border border-cafe-border rounded-xl focus:ring-2 focus:ring-cafe-orange/20 outline-none transition-all appearance-none"
                    >
                      {[1,2,3,4,5,6,8,10].map(n => <option key={n} value={n}>{n} {n === 1 ? 'Guest' : 'Guests'}</option>)}
                    </select>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-cafe-muted">Date</label>
                  <div className="relative">
                    <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-cafe-muted" />
                    <input 
                      type="date" 
                      required
                      value={resDate}
                      onChange={(e) => setResDate(e.target.value)}
                      className="w-full pl-12 pr-4 py-3.5 bg-white border border-cafe-border rounded-xl focus:ring-2 focus:ring-cafe-orange/20 outline-none transition-all"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-cafe-muted">Time</label>
                  <div className="relative">
                    <Clock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-cafe-muted" />
                    <input 
                      type="time" 
                      required
                      value={resTime}
                      onChange={(e) => setResTime(e.target.value)}
                      className="w-full pl-12 pr-4 py-3.5 bg-white border border-cafe-border rounded-xl focus:ring-2 focus:ring-cafe-orange/20 outline-none transition-all"
                    />
                  </div>
                </div>
              </div>

              <button 
                type="submit" 
                disabled={resSubmitting}
                className="btn-primary w-full py-4 flex items-center justify-center gap-2 group"
              >
                {resSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />}
                {resSubmitting ? 'Booking...' : 'Confirm Reservation'}
              </button>
            </form>

            <AnimatePresence>
              {resSuccess && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mt-4 p-4 bg-green-50 border border-green-100 text-green-700 rounded-xl text-center text-sm font-medium"
                >
                  Reservation successful! We'll see you at Café Aarnav.
                </motion.div>
              )}
            </AnimatePresence>
          </div>

        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          
          {/* Contact & Location Card */}
          <div className="card p-8">
            <h2 className="text-xl font-bold font-serif mb-8 text-[#2D241E]">Contact & Location</h2>
            
            <div className="space-y-8">
              <div className="flex items-center gap-5 group cursor-pointer">
                <div className="w-10 h-10 bg-orange-50 rounded-full flex items-center justify-center text-cafe-orange group-hover:bg-cafe-orange group-hover:text-white transition-all">
                  <Phone className="w-5 h-5" />
                </div>
                <span className="font-bold text-gray-700">{info.phone}</span>
              </div>
              <div className="flex items-center gap-5 group cursor-pointer">
                <div className="w-10 h-10 bg-orange-50 rounded-full flex items-center justify-center text-cafe-orange group-hover:bg-cafe-orange group-hover:text-white transition-all">
                  <MapPin className="w-5 h-5" />
                </div>
                <span className="font-bold text-gray-700">{info.address}</span>
              </div>
              <div className="flex items-center gap-5 group cursor-pointer">
                <div className="w-10 h-10 bg-orange-50 rounded-full flex items-center justify-center text-cafe-orange group-hover:bg-cafe-orange group-hover:text-white transition-all">
                  <Globe className="w-5 h-5" />
                </div>
                <span className="font-bold text-cafe-orange hover:underline">{info.website}</span>
              </div>
              <div className="flex items-center gap-5 group cursor-pointer">
                <div className="w-10 h-10 bg-orange-50 rounded-full flex items-center justify-center text-cafe-orange group-hover:bg-cafe-orange group-hover:text-white transition-all">
                  <Mail className="w-5 h-5" />
                </div>
                <span className="font-bold text-cafe-orange hover:underline">{info.email}</span>
              </div>
            </div>

            <div className="mt-10">
              <button className="btn-primary w-full py-5 text-lg shadow-xl shadow-cafe-orange/30 flex items-center justify-center gap-3">
                <Phone className="w-6 h-6 fill-current" /> Call Now
              </button>
            </div>

            {/* Real Google Map Embed */}
            <div className="mt-8 h-64 bg-gray-100 rounded-2xl relative overflow-hidden border border-cafe-border shadow-inner">
              <iframe 
                width="100%" 
                height="100%" 
                style={{ border: 0 }} 
                loading="lazy" 
                allowFullScreen 
                referrerPolicy="no-referrer-when-downgrade"
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3805.34848555462!2d78.3887!3d17.4875!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3bcb91f3f7e1b5b5%3A0x1b8b8b8b8b8b8b8b!2sKPHB%207th%20Phase%2C%20Hyderabad!5e0!3m2!1sen!2sin!4v1620000000000!5m2!1sen!2sin"
              ></iframe>
            </div>

            <div className="mt-8 pt-8 border-t border-cafe-border flex justify-between items-center">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-cafe-muted mb-4">Follow Us</h3>
                <div className="flex gap-4">
                  <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" className="w-10 h-10 rounded-xl bg-gray-50 flex items-center justify-center text-cafe-muted hover:bg-cafe-orange hover:text-white transition-all">
                    <Facebook className="w-5 h-5" />
                  </a>
                  <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" className="w-10 h-10 rounded-xl bg-gray-50 flex items-center justify-center text-cafe-muted hover:bg-cafe-orange hover:text-white transition-all">
                    <Instagram className="w-5 h-5" />
                  </a>
                  <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" className="w-10 h-10 rounded-xl bg-gray-50 flex items-center justify-center text-cafe-muted hover:bg-cafe-orange hover:text-white transition-all">
                    <Twitter className="w-5 h-5" />
                  </a>
                </div>
              </div>
              <a href="/admin" className="text-xs font-bold text-cafe-orange hover:underline">
                Owner Dashboard
              </a>
            </div>
          </div>

          {/* Nearby Businesses */}
          <div className="card p-8">
            <h2 className="text-xs font-bold tracking-widest text-cafe-muted uppercase mb-6">Nearby Businesses</h2>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-gray-100 rounded-xl flex items-center justify-center">
                🍲
              </div>
              <div>
                <h3 className="font-bold">Spice Garden</h3>
                <p className="text-xs text-cafe-muted">Restaurant · 0.7 km · ★ 4.6</p>
              </div>
            </div>
          </div>

        </div>

      </div>
      </div>
    </div>
  );
}
