import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { ShoppingCart, Package, Minus, Plus, Trash2, X, Search, CheckCircle, Loader, Clock, Home, XCircle, Zap, ChevronDown, Filter, DollarSign, Star, MessageSquare, Users, Copy, Share2 } from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, setDoc, onSnapshot, setLogLevel, collection, addDoc, writeBatch, increment, getDoc, updateDoc } from 'firebase/firestore';

// --- Firebase Configuration & Setup ---
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
const firebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : {};
const initialAuthToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;

// Set Firestore debug logging (optional, but helpful)
setLogLevel('debug');


// --- Product Data ---
const PRODUCTS = [
  { id: 1, name: "Minimalist Desk Lamp with Wireless Charger", price: 69.99, imageUrl: "https://placehold.co/400x300/F0F4FF/4F46E5?text=Lamp+%26+Style", category: "Home" },
  { id: 2, name: "Ergonomic Mechanical Keyboard (Tactile Brown Switches)", price: 129.00, imageUrl: "https://placehold.co/400x300/F0FDF4/15803D?text=Keyboard+%26+Code", category: "Tech" },
  { id: 3, name: "Noise-Cancelling Over-Ear Headphones Pro", price: 249.50, imageUrl: "https://placehold.co/400x300/FEFCE8/EAB308?text=Audio+%26+Zen", category: "Tech" },
  { id: 4, name: "Smart Watch Series 7 Titanium Edition", price: 399.00, imageUrl: "https://placehold.co/400x300/F7F0F0/DC2626?text=Watch+%26+Fitness", category: "Tech" },
  { id: 5, name: "Vegan Leather Commuter Backpack - Black", price: 85.00, imageUrl: "https://placehold.co/400x300/FDF2F8/A855F7?text=Bag+%26+Travel", category: "Accessories" },
  { id: 6, name: "4K Ultra HD Curved Gaming Monitor 32-Inch", price: 499.99, imageUrl: "https://placehold.co/400x300/EFF6FF/2563EB?text=Display+%26+Work", category: "Tech" },
  { id: 7, name: "Aromatherapy Diffuser and Essential Oil Set", price: 34.99, imageUrl: "https://placehold.co/400x300/F0FDF4/064E3B?text=Diffuser+%26+Relax", category: "Home" },
  { id: 8, name: "Ultra Soft Weighted Blanket (15lb, Grey)", price: 95.00, imageUrl: "https://placehold.co/400x300/FEF3C7/D97706?text=Blanket+%26+Comfort", category: "Home" },
  { id: 10, name: "Digital Art Tablet with Pressure Sensitivity", price: 199.00, imageUrl: "https://placehold.co/400x300/F0F4FF/6366F1?text=Tablet+%26+Draw", category: "Tech" },
  { id: 11, name: "Portable SSD (2TB) NVMe High Speed", price: 145.50, imageUrl: "https://placehold.co/400x300/FEF3F3/F43F5E?text=SSD+%26+Data", category: "Tech" },
  { id: 9, name: "Smart Insulated Water Bottle with Hydration Tracking", price: 45.00, imageUrl: "https://placehold.co/400x300/D1FAE5/14532D?text=Bottle+%26+Hydrate", category: "Wellness" },
  { id: 12, name: "High-Performance Natural Rubber Yoga Mat", price: 59.99, imageUrl: "https://placehold.co/400x300/F5F5F4/57534E?text=Yoga+%26+Stretch", category: "Wellness" },
  { id: 13, name: "Smart Jump Rope with Digital Counter", price: 49.00, imageUrl: "https://placehold.co/400x300/F3E8FF/5B21B6?text=Rope+%26+Jump", category: "Fitness" },
  { id: 14, name: "Resistance Band Set (5-Piece Heavy Duty)", price: 29.99, imageUrl: "https://placehold.co/400x300/FFEDD5/D97706?text=Bands+%26+Strength", category: "Fitness" },
];

// Extract unique categories for the filter dropdown
const CATEGORIES = ['All', ...new Set(PRODUCTS.map(p => p.category))];

// Fixed discount configuration
const VALID_CODE = 'SAVE10';
const DISCOUNT_PERCENTAGE = 0.10; // 10%

// --- Utility Functions ---
const mergeProductData = (product, realTimeStock) => ({
    ...product,
    stock: realTimeStock[product.id] !== undefined ? realTimeStock[product.id] : 0, 
});

// Simple unique ID generator for collaboration
const generateCollabId = () => {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
};

// --- Generic Modal Component ---
const Modal = ({ isOpen, onClose, title, children }) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4 transition-opacity duration-300">
            <div className="bg-white p-6 rounded-xl shadow-2xl max-w-2xl w-full transform scale-100 transition-transform duration-300 relative">
                <div className="flex justify-between items-center pb-4 border-b border-gray-200 mb-4">
                    <h2 className="text-2xl font-bold text-gray-800">{title}</h2>
                    <button
                        onClick={onClose}
                        className="p-1 text-gray-400 hover:text-gray-600 transition rounded-full hover:bg-gray-100"
                        aria-label="Close modal"
                    >
                        <X size={24} />
                    </button>
                </div>
                {children}
            </div>
        </div>
    );
};

// --- Star Rating Component ---
const RatingStars = ({ rating, size = 16, count, isStatic = true, onRate }) => {
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 !== 0;

    const stars = Array.from({ length: 5 }, (_, index) => {
        const starValue = index + 1;
        let color = 'text-gray-300';
        let fill = 'none';

        if (starValue <= fullStars) {
            color = 'text-yellow-500';
            fill = 'currentColor';
        } else if (hasHalfStar && starValue === fullStars + 1) {
            color = 'text-yellow-500';
            fill = 'none'; 
        }

        return (
            <Star
                key={index}
                size={size}
                className={`cursor-pointer transition duration-100 ${color}`}
                fill={fill}
                onClick={isStatic ? undefined : () => onRate(starValue)}
            />
        );
    });

    return (
        <div className="flex items-center space-x-0.5">
            {stars}
            <span className="text-sm font-semibold text-gray-700 ml-2">
                {rating > 0 ? rating.toFixed(1) : '—'}
            </span>
            {count !== undefined && count > 0 && (
                <span className="text-xs text-gray-500">({count} reviews)</span>
            )}
        </div>
    );
};

// --- Review Form Component (Internal) ---
const ReviewForm = ({ product, userId, db, appId, onSuccess }) => {
    const [rating, setRating] = useState(0);
    const [comment, setComment] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [message, setMessage] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (rating === 0 || !comment.trim()) {
            setMessage('Please provide a rating and a comment.');
            return;
        }

        setIsSubmitting(true);
        setMessage('');

        try {
            // Path: /artifacts/{appId}/public/data/reviews
            const reviewsCollectionRef = collection(db, 'artifacts', appId, 'public', 'data', 'reviews');
            
            await addDoc(reviewsCollectionRef, {
                productId: product.id,
                userId: userId,
                rating: rating,
                comment: comment.trim(),
                timestamp: Date.now(),
                productName: product.name,
            });

            setMessage('Review submitted successfully!');
            setRating(0);
            setComment('');
            setTimeout(onSuccess, 1500); // Close modal after 1.5s
        } catch (error) {
            console.error("Error submitting review: ", error);
            setMessage('Failed to submit review. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="p-4 border border-gray-100 rounded-lg bg-gray-50">
            <h4 className="text-lg font-bold text-gray-800 mb-3">Share Your Feedback</h4>
            
            <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">Your Rating</label>
                <div className="flex space-x-1">
                    <RatingStars 
                        rating={rating} 
                        size={24} 
                        isStatic={false} 
                        onRate={setRating} 
                    />
                    <span className="ml-3 text-lg font-bold text-indigo-600">{rating} / 5</span>
                </div>
            </div>

            <div className="mb-4">
                <label htmlFor="comment" className="block text-sm font-medium text-gray-700 mb-1">Comment</label>
                <textarea
                    id="comment"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    rows="3"
                    className="w-full border border-gray-300 rounded-lg p-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
                    placeholder={`What do you think of the ${product.name}?`}
                    required
                ></textarea>
            </div>

            <button
                type="submit"
                disabled={isSubmitting || rating === 0 || !comment.trim()}
                className="w-full bg-green-500 text-white py-2 rounded-lg font-semibold hover:bg-green-600 transition disabled:bg-gray-400 flex items-center justify-center"
            >
                {isSubmitting ? (
                    <>
                        <Loader size={20} className="animate-spin mr-2" /> Submitting...
                    </>
                ) : (
                    'Submit Review'
                )}
            </button>
            {message && (
                <p className={`mt-2 text-sm text-center ${message.includes('success') ? 'text-green-600' : 'text-red-600'}`}>
                    {message}
                </p>
            )}
        </form>
    );
};


// --- Cart Item Component ---
const CartItem = ({ item, product, updateQuantity, removeFromCart }) => {
  if (!product) return null;

  const { name, price, imageUrl, stock } = product;

  return (
    <div className="flex items-center space-x-4 py-3 border-b border-gray-100 last:border-b-0">
      {/* Product Image and Info */}
      <img
        src={imageUrl}
        alt={name}
        className="w-16 h-16 object-cover rounded-xl flex-shrink-0"
        onError={(e) => { e.target.onerror = null; e.target.src = "https://placehold.co/64x64/CCCCCC/333333?text=Product"; }}
      />
      <div className="flex-grow">
        <h3 className="font-semibold text-gray-800 text-sm">{name}</h3>
        <p className="text-xs text-gray-500">${price.toFixed(2)}</p>
      </div>

      {/* Quantity Controls and Price */}
      <div className="flex items-center space-x-2 flex-shrink-0">
        {/* Quantity Controls */}
        <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden">
          <button
            onClick={() => updateQuantity(item.id, item.quantity - 1)}
            disabled={item.quantity <= 1}
            className="p-1 text-gray-500 hover:bg-gray-50 disabled:opacity-50 transition"
            aria-label="Decrease quantity"
          >
            <Minus size={14} />
          </button>
          <span className="w-8 text-center text-sm font-medium text-gray-700 select-none">
            {item.quantity}
          </span>
          <button
            onClick={() => updateQuantity(item.id, item.quantity + 1)}
            disabled={item.quantity >= stock}
            className="p-1 text-gray-500 hover:bg-gray-50 disabled:opacity-50 transition"
            aria-label="Increase quantity"
          >
            <Plus size={14} />
          </button>
        </div>

        {/* Item Total */}
        <span className="font-bold text-gray-900 w-16 text-right text-sm hidden sm:block">
          ${(product.price * item.quantity).toFixed(2)}
        </span>

        {/* Remove Button */}
        <button
          onClick={() => removeFromCart(item.id)}
          className="p-1 text-red-500 hover:bg-red-50 rounded-full transition"
          aria-label="Remove item from cart"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
};

// --- Order Success Modal ---
const CheckoutSuccessModal = ({ isOpen, onClose, orderTotal }) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4 transition-opacity duration-300">
            <div className="bg-white p-8 rounded-xl shadow-2xl max-w-sm w-full transform scale-100 transition-transform duration-300">
                <div className="text-center">
                    <CheckCircle size={64} className="text-green-500 mx-auto mb-4 animate-bounce-once" />
                    <h2 className="text-2xl font-bold text-gray-800 mb-2">Order Placed Successfully!</h2>
                    <p className="text-gray-600 mb-4">Your items are on their way to you.</p>
                    
                    <div className="bg-green-50 p-4 rounded-lg mb-6">
                        <p className="text-sm text-green-700 font-semibold">
                            Total Charged: <span className="text-xl font-extrabold text-green-600">${orderTotal.toFixed(2)}</span>
                        </p>
                    </div>

                    <button
                        onClick={onClose}
                        className="w-full bg-indigo-600 text-white py-3 rounded-lg font-semibold hover:bg-indigo-700 transition"
                    >
                        Continue Shopping
                    </button>
                </div>
            </div>
        </div>
    );
};


// --- Main Application Component ---
const App = () => {
  // Firebase State
  const [db, setDb] = useState(null);
  const [auth, setAuth] = useState(null);
  const [userId, setUserId] = useState(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isDataLoading, setIsDataLoading] = useState(true);
  const [realTimeStock, setRealTimeStock] = useState({}); 
  const [reviews, setReviews] = useState({});

  // App State
  const [cart, setCart] = useState([]);
  const [orders, setOrders] = useState([]); 
  const [view, setView] = useState('shop');
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [discountCode, setDiscountCode] = useState('');
  const [discountApplied, setDiscountApplied] = useState(null);
  const [isCheckoutSuccessModalOpen, setIsCheckoutSuccessModalOpen] = useState(false); 
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sortOption, setSortOption] = useState('price-asc');
  const [selectedProductForReview, setSelectedProductForReview] = useState(null); 
  
  // NEW STATE FOR COLLABORATION
  const [collaborationId, setCollaborationId] = useState(null);

  // Memoized product list merged with real-time stock
  const MERGED_PRODUCTS = useMemo(() => {
    return PRODUCTS.map(p => mergeProductData(p, realTimeStock));
  }, [realTimeStock]);

  const findProduct = useCallback((id) => MERGED_PRODUCTS.find(p => p.id === id), [MERGED_PRODUCTS]);

  // Function to calculate average rating
  const getProductRating = useCallback((productId) => {
      const productReviews = reviews[productId] || [];
      if (productReviews.length === 0) return { average: 0, count: 0 };

      const totalRating = productReviews.reduce((sum, review) => sum + review.rating, 0);
      return { 
          average: (totalRating / productReviews.length), 
          count: productReviews.length 
      };
  }, [reviews]);


  // --- Firebase Initialization and Auth ---
  useEffect(() => {
    if (Object.keys(firebaseConfig).length === 0) {
        console.error("Firebase configuration is missing.");
        setIsAuthReady(true);
        setIsDataLoading(false);
        return;
    }
    
    const app = initializeApp(firebaseConfig);
    const authInstance = getAuth(app);
    const dbInstance = getFirestore(app);

    setDb(dbInstance);
    setAuth(authInstance);

    const unsubscribe = onAuthStateChanged(authInstance, async (user) => {
        if (user) {
            setUserId(user.uid);
            setIsAuthReady(true);
        } else {
            try {
                if (initialAuthToken) {
                    await signInWithCustomToken(authInstance, initialAuthToken);
                } else {
                    await signInAnonymously(authInstance);
                }
            } catch (error) {
                console.error("Authentication failed:", error);
                setUserId(crypto.randomUUID()); 
                setIsAuthReady(true);
            }
        }
    });

    return () => unsubscribe();
  }, []);

  // --- Firestore Path Helper (CRUCIAL REFACTOR) ---
  const getCartDocRef = useCallback((collabId) => {
      if (!db || !userId) return null;

      if (collabId) {
          // Public Shared Cart Path: /artifacts/{appId}/public/data/collaborativeCarts/{collaborationId}
          return doc(db, 'artifacts', appId, 'public', 'data', 'collaborativeCarts', collabId);
      } else {
          // Private Cart Path: /artifacts/{appId}/users/{userId}/cartItems/currentCart
          return doc(db, 'artifacts', appId, 'users', userId, 'cartItems', 'currentCart');
      }
  }, [db, userId]);

  // --- Firestore Persistence Logic: Cart Saver ---
  const saveCartToFirestore = useCallback(async (newCart, currentCollabId) => {
    const docRef = getCartDocRef(currentCollabId);
    if (docRef) {
      try {
        await setDoc(docRef, { 
          cart: newCart, 
          updatedAt: Date.now(),
          ownerId: currentCollabId ? null : userId 
        }, { merge: true });
        console.log(`Cart saved to Firestore (${currentCollabId ? 'Shared' : 'Private'}).`);
      } catch (e) {
        console.error("Error writing cart document: ", e);
      }
    }
  }, [getCartDocRef, userId]);


  // --- Firestore Persistence Logic: Cart Listener (Reacts to collaborationId) ---
  useEffect(() => {
    if (!isAuthReady || !db || !userId) return;

    const docRef = getCartDocRef(collaborationId);
    if (!docRef) return;

    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (Array.isArray(data.cart)) {
          setCart(data.cart);
        }
      } else {
        setCart([]);
        saveCartToFirestore([], collaborationId); 
      }
    }, (error) => {
      console.error("Error listening to cart snapshot:", error);
    });

    return () => unsubscribe();
  }, [isAuthReady, db, userId, collaborationId, getCartDocRef, saveCartToFirestore]);

  // --- Collaboration Management Functions ---
  const handleStartCollaboration = useCallback(async () => {
    const newCollabId = generateCollabId();
    
    const privateCartDocRef = getCartDocRef(null);
    const privateCartSnap = await getDoc(privateCartDocRef);
    const privateCart = privateCartSnap.exists() ? privateCartSnap.data().cart : [];
    
    const sharedCartDocRef = getCartDocRef(newCollabId);
    await setDoc(sharedCartDocRef, {
        cart: privateCart,
        updatedAt: Date.now(),
        creatorId: userId,
        collaborationId: newCollabId
    });

    await saveCartToFirestore([], null);

    setCollaborationId(newCollabId);
    
  }, [getCartDocRef, saveCartToFirestore, userId]);
  
  const handleJoinCollaboration = useCallback(async (collabIdToJoin) => {
      if (!collabIdToJoin) return;
      
      const sharedCartDocRef = getCartDocRef(collabIdToJoin);
      const privateCartDocRef = getCartDocRef(null);
      
      const [sharedSnap, privateSnap] = await Promise.all([
          getDoc(sharedCartDocRef),
          getDoc(privateCartDocRef)
      ]);
      
      if (!sharedSnap.exists()) {
          console.error("Collaboration ID not found.");
          return;
      }
      
      const sharedCart = sharedSnap.data().cart || [];
      const privateCart = privateSnap.exists() ? privateSnap.data().cart : [];
      
      const mergedCartMap = new Map();
      
      sharedCart.forEach(item => mergedCartMap.set(item.id, item.quantity));
      
      privateCart.forEach(item => {
          const currentQty = mergedCartMap.get(item.id) || 0;
          mergedCartMap.set(item.id, currentQty + item.quantity);
      });
      
      const mergedCart = Array.from(mergedCartMap, ([id, quantity]) => ({ id, quantity }));

      await setDoc(sharedCartDocRef, {
          cart: mergedCart,
          updatedAt: Date.now(),
          collaborationId: collabIdToJoin,
          creatorId: sharedSnap.data().creatorId 
      });
      
      await saveCartToFirestore([], null);
      
      setCollaborationId(collabIdToJoin);

  }, [getCartDocRef, saveCartToFirestore]);

  const handleLeaveCollaboration = useCallback(async () => {
    const sharedCartDocRef = getCartDocRef(collaborationId);
    const sharedCartSnap = await getDoc(sharedCartDocRef);
    const sharedCart = sharedCartSnap.exists() ? sharedCartSnap.data().cart : [];
    
    await saveCartToFirestore(sharedCart, null);

    setCollaborationId(null);
    
  }, [collaborationId, getCartDocRef, saveCartToFirestore]);


  // --- Other Firestore Persistence Logics (Unchanged) ---

  // Inventory Listener
  useEffect(() => {
    if (!isAuthReady || !db) return;

    const inventoryCollectionRef = collection(db, 'artifacts', appId, 'public', 'data', 'inventory');

    const unsubscribe = onSnapshot(inventoryCollectionRef, async (snapshot) => {
        const stockMap = {};
        
        snapshot.forEach((doc) => {
            stockMap[parseInt(doc.id)] = doc.data().stock;
        });

        if (snapshot.empty) {
            console.log("Initializing inventory collection for the first time.");
            const batch = writeBatch(db);
            PRODUCTS.forEach(product => {
                const docRef = doc(inventoryCollectionRef, String(product.id));
                batch.set(docRef, { stock: 10, productId: product.id });
                stockMap[product.id] = 10;
            });
            await batch.commit();
        }
        
        setRealTimeStock(stockMap);
        setIsDataLoading(false);
    }, (error) => {
        console.error("Error listening to inventory snapshot:", error);
        setIsDataLoading(false);
    });

    return () => unsubscribe();
  }, [isAuthReady, db]);

  // Reviews Listener
  useEffect(() => {
    if (!isAuthReady || !db) return;

    const reviewsCollectionRef = collection(db, 'artifacts', appId, 'public', 'data', 'reviews');

    const unsubscribe = onSnapshot(reviewsCollectionRef, (snapshot) => {
        const fetchedReviews = {};
        snapshot.docs.forEach((doc) => {
            const review = doc.data();
            const productId = review.productId;
            if (productId !== undefined) {
                if (!fetchedReviews[productId]) {
                    fetchedReviews[productId] = [];
                }
                fetchedReviews[productId].push({ id: doc.id, ...review });
            }
        });
        
        Object.keys(fetchedReviews).forEach(key => {
            fetchedReviews[key].sort((a, b) => b.timestamp - a.timestamp);
        });

        setReviews(fetchedReviews);
    }, (error) => {
        console.error("Error listening to reviews snapshot:", error);
    });

    return () => unsubscribe();
  }, [isAuthReady, db]);

  // Orders Listener
  useEffect(() => {
    if (!isAuthReady || !db || !userId) return;

    const ordersCollectionRef = collection(db, 'artifacts', appId, 'users', userId, 'orders');

    const unsubscribe = onSnapshot(ordersCollectionRef, (snapshot) => {
        const fetchedOrders = [];
        snapshot.forEach((doc) => {
            fetchedOrders.push({ id: doc.id, ...doc.data() });
        });
        
        const sortedOrders = fetchedOrders.sort((a, b) => b.timestamp - a.timestamp);
        setOrders(sortedOrders);
    }, (error) => {
        console.error("Error listening to orders snapshot:", error);
    });

    return () => unsubscribe();
  }, [isAuthReady, db, userId]);

  // --- Cart Manipulation Functions ---
  const addToCart = useCallback((productId) => {
    setCart(prevCart => {
      const existingItem = prevCart.find(item => item.id === productId);
      const product = findProduct(productId);
      let newCart;

      if (!product) return prevCart;

      if (existingItem) {
        if (existingItem.quantity >= product.stock) {
            console.log("Cannot add, stock limit reached.");
            return prevCart;
        }

        newCart = prevCart.map(item =>
          item.id === productId ? { ...item, quantity: item.quantity + 1 } : item
        );
      } else {
        if (product.stock <= 0) return prevCart;
        newCart = [...prevCart, { id: productId, quantity: 1 }];
      }
      
      saveCartToFirestore(newCart, collaborationId); 
      
      return newCart;
    });
    if (!isCartOpen) setIsCartOpen(true);
  }, [isCartOpen, saveCartToFirestore, findProduct, collaborationId]);

  const updateQuantity = useCallback((productId, newQuantity) => {
    setCart(prevCart => {
      if (newQuantity <= 0) {
        const newCart = prevCart.filter(item => item.id !== productId);
        saveCartToFirestore(newCart, collaborationId); 
        return newCart;
      }

      const product = findProduct(productId);
      if (product && newQuantity > product.stock) {
        console.log("Cannot update, stock limit reached.");
        return prevCart;
      }

      const newCart = prevCart.map(item =>
        item.id === productId ? { ...item, quantity: newQuantity } : item
      );

      saveCartToFirestore(newCart, collaborationId); 
      return newCart;
    });
  }, [saveCartToFirestore, findProduct, collaborationId]);

  const removeFromCart = useCallback((productId) => {
    setCart(prevCart => {
        const newCart = prevCart.filter(item => item.id !== productId);
        saveCartToFirestore(newCart, collaborationId); 
        return newCart;
    });
  }, [saveCartToFirestore, collaborationId]);
  
  // --- Discount, Calculations, Checkout Logic (Unchanged in core logic) ---
  const applyDiscount = useCallback(() => {
    if (discountCode.toUpperCase() === VALID_CODE) {
      setDiscountApplied('VALID');
    } else {
      setDiscountApplied('INVALID');
    }
  }, [discountCode]);

  const { totalItems, subtotal, discountAmount, total } = useMemo(() => {
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = cart.reduce((sum, item) => {
      const product = findProduct(item.id);
      return sum + (product ? product.price * item.quantity : 0);
    }, 0);
    
    let discount = 0;
    if (discountApplied === 'VALID') {
      discount = subtotal * DISCOUNT_PERCENTAGE;
    }
    
    const finalTotal = subtotal - discount;

    return { 
      totalItems, 
      subtotal, 
      discountAmount: discount, 
      total: finalTotal 
    };
  }, [cart, discountApplied, findProduct]);

  const handleCheckout = useCallback(async () => {
    if (cart.length === 0 || !db || !userId) return;

    const batch = writeBatch(db);
    const ordersCollectionRef = collection(db, 'artifacts', appId, 'users', userId, 'orders');
    const inventoryCollectionRef = collection(db, 'artifacts', appId, 'public', 'data', 'inventory');

    const orderItems = [];
    let hasStockIssue = false;

    for (const item of cart) {
        const product = findProduct(item.id);

        if (!product || item.quantity > product.stock) {
            hasStockIssue = true;
            console.error(`Stock issue for product ${item.id}. Required: ${item.quantity}, Available: ${product?.stock}`);
            break; 
        }

        orderItems.push({
            id: item.id,
            name: product.name,
            price: product.price,
            quantity: item.quantity,
            lineTotal: product.price * item.quantity,
        });

        const inventoryDocRef = doc(inventoryCollectionRef, String(item.id));
        batch.update(inventoryDocRef, { 
            stock: increment(-item.quantity) 
        });
    }

    if (hasStockIssue) {
        console.error("Checkout aborted due to insufficient stock.");
        return; 
    }

    const newOrderRef = doc(ordersCollectionRef);
    batch.set(newOrderRef, {
        items: orderItems,
        subtotal: subtotal, 
        discount: discountAmount,
        total: total,
        timestamp: Date.now(),
        userId: userId,
        status: 'Completed',
        collaboration: collaborationId || 'private' 
    });

    try {
        await batch.commit();
        
        await saveCartToFirestore([], collaborationId);
        
        setDiscountCode('');
        setDiscountApplied(null);
        setIsCheckoutSuccessModalOpen(true);

        console.log("Order placed and stock updated successfully!");
    } catch (e) {
        console.error("Error during atomic checkout transaction: ", e);
    }
  }, [cart, db, userId, subtotal, discountAmount, total, findProduct, saveCartToFirestore, collaborationId]); 

  // --- Search, Filter, and Sort Logic (Unchanged) ---
  const filteredAndSortedProducts = useMemo(() => {
    let results = MERGED_PRODUCTS;

    if (searchTerm) {
        const lowerCaseSearch = searchTerm.toLowerCase();
        results = results.filter(product =>
          product.name.toLowerCase().includes(lowerCaseSearch)
        );
    }

    if (selectedCategory !== 'All') {
        results = results.filter(product => product.category === selectedCategory);
    }

    results.sort((a, b) => {
        if (sortOption === 'price-asc') {
            return a.price - b.price;
        } else if (sortOption === 'price-desc') {
            return b.price - a.price;
        }
        return 0;
    });

    return results;
  }, [searchTerm, selectedCategory, sortOption, MERGED_PRODUCTS]);
  
  // --- Product Card Component (Internal) ---
  const ProductCard = ({ product }) => {
    const { average, count } = getProductRating(product.id);
    
    return (
        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-xl hover:shadow-2xl hover:-translate-y-1 transition duration-300 flex flex-col">
          <img
            src={product.imageUrl}
            alt={product.name}
            // Image height for "few big" look
            className="w-full h-64 object-cover rounded-lg mb-4 transform hover:scale-[1.02] transition duration-500"
            onError={(e) => { e.target.onerror = null; e.target.src = "https://placehold.co/400x300/CCCCCC/333333?text=Product"; }}
          />
          
          <div className="flex flex-col mb-2 h-16"> 
            <h3 className="text-lg font-bold text-gray-900 leading-tight line-clamp-2">
                {product.name}
            </h3>
            <span className="text-xs font-semibold px-2 py-0.5 bg-indigo-50 text-indigo-600 rounded-full self-start mt-1">
                {product.category}
            </span>
          </div>
          
          <div className="mb-3">
            <RatingStars rating={average} count={count} size={16} />
          </div>

          <p className="text-3xl font-extrabold text-indigo-700 mt-1 mb-4">${product.price.toFixed(2)}</p>
          
          <div className="flex justify-between items-center mb-4 pt-2 border-t border-gray-100">
              <p className={`text-sm flex items-center font-bold px-2 py-1 rounded-full ${product.stock > 5 ? 'bg-green-100 text-green-700' : product.stock > 0 ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'}`}>
                <Package size={14} className="mr-1" />
                {product.stock > 0 ? `${product.stock} in Stock` : 'Out of Stock'}
              </p>
              
              <button
                  onClick={() => setSelectedProductForReview(product)}
                  className="flex items-center text-xs font-semibold text-purple-600 hover:text-purple-800 transition"
              >
                  <MessageSquare size={14} className="mr-1" />
                  {count > 0 ? 'View Reviews' : 'Add Review'}
              </button>
          </div>
          

          <button
            onClick={() => addToCart(product.id)}
            disabled={product.stock <= 0}
            className="mt-auto w-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white py-3 rounded-lg font-semibold text-lg hover:from-indigo-700 hover:to-purple-700 transition duration-200 disabled:bg-gray-400 disabled:cursor-not-allowed shadow-md hover:shadow-lg shadow-indigo-300"
          >
            <div className="flex items-center justify-center">
              <ShoppingCart size={20} className="mr-2" />
              {product.stock <= 0 ? 'Out of Stock' : 'Add to Cart'}
            </div>
          </button>
        </div>
    );
  };
  
  // --- Review Modal Content (Internal) ---
  const ReviewModalContent = ({ product }) => {
    const allReviews = reviews[product.id] || [];
    const { average, count } = getProductRating(product.id);
    const hasReviewed = allReviews.some(review => review.userId === userId);

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-full max-h-[70vh] overflow-y-auto">
            {/* Review Display Section */}
            <div>
                <div className="bg-indigo-50 p-4 rounded-xl mb-4">
                    <h4 className="text-xl font-bold text-gray-800 mb-2">
                        {product.name} Reviews
                    </h4>
                    <div className="flex items-center space-x-4">
                        <span className="text-5xl font-extrabold text-indigo-600">{average.toFixed(1)}</span>
                        <div>
                            <RatingStars rating={average} size={20} />
                            <p className="text-sm text-gray-600">{count} total ratings</p>
                        </div>
                    </div>
                </div>

                <h5 className="font-bold text-gray-700 mb-3 border-b pb-1">All Feedback ({count})</h5>
                <div className="space-y-4">
                    {allReviews.length === 0 ? (
                        <p className="text-gray-500 text-sm italic">No reviews yet. Be the first!</p>
                    ) : (
                        allReviews.map((review) => (
                            <div key={review.id} className="p-3 bg-white border border-gray-200 rounded-lg shadow-sm">
                                <div className="flex justify-between items-center mb-1">
                                    <RatingStars rating={review.rating} size={14} />
                                    <span className="text-xs text-gray-500">
                                        {new Date(review.timestamp).toLocaleDateString()}
                                    </span>
                                </div>
                                <p className="text-sm font-medium text-gray-700 mb-1">{review.comment}</p>
                                <p className="text-xs text-indigo-500 font-mono truncate">
                                    User ID: {review.userId}
                                </p>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Review Submission Form */}
            <div>
                {hasReviewed ? (
                    <div className="p-4 bg-yellow-50 text-yellow-800 rounded-xl text-center font-medium flex items-center justify-center">
                        <Zap size={20} className="mr-2" />
                        You have already submitted a review for this product.
                    </div>
                ) : (
                    <ReviewForm 
                        product={product} 
                        userId={userId} 
                        db={db} 
                        appId={appId} 
                        onSuccess={() => setSelectedProductForReview(null)}
                    />
                )}
            </div>
        </div>
    );
  };
  
  // --- Order History Component ---
  const OrderHistory = () => (
    <div className="p-4 sm:p-6 bg-white rounded-xl shadow-lg h-full w-full">
        <div className="flex justify-between items-center pb-4 border-b border-indigo-100">
            <h2 className="text-3xl font-extrabold text-gray-800 flex items-center">
                <Clock size={28} className="mr-2 text-indigo-600" />
                Your Order History
            </h2>
            <button 
                onClick={() => setView('shop')} 
                className="p-2 flex items-center text-sm font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50 rounded-lg transition"
            >
                <Home size={18} className="mr-1"/> Back to Shop
            </button>
        </div>
        
        {orders.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
                <Package size={48} className="mx-auto mb-3" />
                <p className="text-xl font-medium">You haven't placed any orders yet.</p>
                <p className="text-sm">Complete a checkout to see your history here!</p>
            </div>
        ) : (
            <div className="space-y-6 pt-4">
                {orders.map((order, index) => (
                    <div key={order.id} className="border border-gray-200 rounded-xl p-4 shadow-sm bg-gray-50 transition">
                        <div className="flex justify-between items-start pb-2 border-b border-gray-200 mb-2">
                            <div>
                                <h3 className="font-bold text-xl text-indigo-700">Order #{orders.length - index}</h3>
                                <p className="text-xs text-gray-500">
                                    Placed: {new Date(order.timestamp).toLocaleDateString()}
                                </p>
                            </div>
                            <span className="text-3xl font-extrabold text-green-600">${order.total.toFixed(2)}</span>
                        </div>
                        
                        <div className="space-y-1 text-sm pt-2">
                            {order.items.map((item) => (
                                <div key={item.id} className="flex justify-between">
                                    <span className="text-gray-600 truncate mr-2">{item.name} <span className="text-xs italic">x {item.quantity}</span></span>
                                    <span className="font-medium flex-shrink-0">${item.lineTotal.toFixed(2)}</span>
                                </div>
                            ))}
                        </div>
                        
                        <div className="pt-3 mt-3 border-t border-gray-200 text-sm">
                            {order.discount > 0 && (
                                <p className="flex justify-between text-red-500 font-medium">
                                    <span>Discount:</span> 
                                    <span>-${order.discount.toFixed(2)}</span>
                                </p>
                            )}
                            <p className="text-xs text-gray-400 mt-1 truncate">Order ID: {order.id}</p>
                        </div>
                    </div>
                ))}
            </div>
        )}
    </div>
  );

  // --- Collaboration Manager Component ---
  const CollaborationManager = () => {
    const [joinId, setJoinId] = useState('');
    const [message, setMessage] = useState('');
    const [isCopySuccess, setIsCopySuccess] = useState(false);

    const handleCopy = () => {
        navigator.clipboard.writeText(collaborationId).then(() => {
            setIsCopySuccess(true);
            setTimeout(() => setIsCopySuccess(false), 2000);
        }).catch(err => {
            console.error('Could not copy text: ', err);
            const input = document.createElement('input');
            input.value = collaborationId;
            document.body.appendChild(input);
            input.select();
            document.execCommand('copy');
            document.body.removeChild(input);
            setIsCopySuccess(true);
            setTimeout(() => setIsCopySuccess(false), 2000);
        });
    };

    const handleJoinClick = async () => {
        if (joinId.length !== 6) {
            setMessage('ID must be 6 characters.');
            return;
        }
        setMessage('Joining...');
        try {
            await handleJoinCollaboration(joinId.toUpperCase());
            setMessage('');
            setJoinId('');
        } catch (e) {
            setMessage('Failed to join or ID not found.');
            console.error(e);
        }
    };

    if (collaborationId) {
        return (
            <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-xl mb-6 shadow-inner">
                <div className="flex items-center justify-between pb-2 border-b border-indigo-200 mb-3">
                    <h3 className="font-bold text-lg text-indigo-700 flex items-center">
                        <Share2 size={20} className="mr-2" /> Shared Cart Active
                    </h3>
                    <button
                        onClick={handleLeaveCollaboration}
                        className="text-sm font-semibold text-red-600 hover:text-red-800 transition"
                    >
                        Leave
                    </button>
                </div>
                
                <p className="text-sm text-indigo-600 mb-2 font-medium">
                    Share this ID with friends:
                </p>
                
                <div className="flex items-center space-x-2 bg-white border border-indigo-300 rounded-lg p-2">
                    <span className="flex-grow font-mono text-xl text-indigo-800 select-all">
                        {collaborationId}
                    </span>
                    <button
                        onClick={handleCopy}
                        className={`p-1.5 rounded-lg transition duration-200 ${isCopySuccess ? 'bg-green-500 text-white' : 'bg-indigo-100 text-indigo-600 hover:bg-indigo-200'}`}
                    >
                        {isCopySuccess ? <CheckCircle size={20} /> : <Copy size={20} />}
                    </button>
                </div>
                <p className="text-xs text-indigo-500 mt-2">
                    All changes are instantly seen by everyone using this ID.
                </p>
            </div>
        );
    }

    return (
        <div className="p-4 bg-gray-50 border border-gray-200 rounded-xl mb-6 shadow-inner">
            <h3 className="font-bold text-lg text-gray-700 flex items-center mb-4">
                <Users size={20} className="mr-2 text-indigo-600" /> Collaborative Shopping
            </h3>
            
            <button
                onClick={handleStartCollaboration}
                className="w-full bg-teal-500 text-white py-2 rounded-lg font-semibold hover:bg-teal-600 transition mb-3"
            >
                Start New Shared Cart
            </button>
            
            <div className="flex items-center my-3">
                <hr className="flex-grow border-gray-300" />
                <span className="px-3 text-sm text-gray-500 font-medium">OR</span>
                <hr className="flex-grow border-gray-300" />
            </div>

            <label htmlFor="join-id" className="block text-sm font-medium text-gray-700 mb-1">
                Join Existing Cart (6-Digit ID)
            </label>
            <div className="flex space-x-2">
                <input
                    id="join-id"
                    type="text"
                    value={joinId}
                    onChange={(e) => setJoinId(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                    className="flex-grow border border-gray-300 rounded-lg p-2 font-mono text-lg focus:ring-indigo-500 focus:border-indigo-500 text-center"
                    placeholder="E.g., 1A2B3C"
                />
                <button
                    onClick={handleJoinClick}
                    disabled={joinId.length !== 6}
                    className="bg-indigo-500 text-white px-4 py-2 rounded-lg font-semibold hover:bg-indigo-600 transition disabled:bg-gray-400"
                >
                    Join
                </button>
            </div>
            {message && <p className="text-sm text-red-500 mt-2">{message}</p>}
        </div>
    );
  };

  // --- Loading Screen ---
  if (isDataLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white font-sans">
        <div className="flex flex-col items-center p-8 bg-white rounded-xl shadow-lg">
          <Loader size={48} className="animate-spin text-indigo-500 mb-4" />
          <p className="text-xl font-semibold text-gray-700">Loading Application Data...</p>
          <p className="text-sm text-gray-500">Establishing connection to secure storage and inventory.</p>
        </div>
      </div>
    );
  }

  // --- Main Render ---
  return (
    <div className="min-h-screen bg-white font-sans">
        
      <CheckoutSuccessModal 
        isOpen={isCheckoutSuccessModalOpen} 
        onClose={() => setIsCheckoutSuccessModalOpen(false)} 
        orderTotal={total}
      />
      
      <Modal
        isOpen={!!selectedProductForReview}
        onClose={() => setSelectedProductForReview(null)}
        title={`Reviews for ${selectedProductForReview?.name || ''}`}
      >
          {selectedProductForReview && (
              <ReviewModalContent product={selectedProductForReview} />
          )}
      </Modal>


      {/* Header and Cart Toggle (Mobile) */}
      <header className="sticky top-0 z-40 bg-white shadow-md p-4 flex justify-between items-center lg:hidden">
        <h1 className="text-xl font-bold text-indigo-600">Aura Tech Shop</h1>
        {view === 'shop' ? (
             <div className="flex space-x-2">
                <button
                    onClick={() => setView('history')}
                    className="p-2 text-gray-600 hover:text-gray-800 transition"
                    aria-label="View order history"
                >
                    <Clock size={24} />
                </button>
                <button
                    onClick={() => setIsCartOpen(true)}
                    className="relative p-2 bg-indigo-50 text-indigo-600 rounded-full hover:bg-indigo-100 transition"
                    aria-label="Open cart"
                >
                    <ShoppingCart size={24} />
                    {totalItems > 0 && (
                        <span className="absolute top-0 right-0 bg-red-500 text-white text-xs font-bold w-5 h-5 flex items-center justify-center rounded-full transform translate-x-1 -translate-y-1">
                            {totalItems}
                        </span>
                    )}
                </button>
            </div>
        ) : (
            <button
                onClick={() => setView('shop')}
                className="p-2 flex items-center text-sm font-semibold text-indigo-600 hover:text-indigo-800 transition"
            >
                <Home size={18} className="mr-1"/> Shop
            </button>
        )}
      </header>

      {/* Main Content Layout */}
      <div className="container mx-auto p-4 lg:p-8 flex">

        {/* --- Primary View Area (Shop or History) --- */}
        <div className={`flex-grow ${view === 'shop' && isCartOpen ? 'hidden lg:block' : 'block'} lg:pr-8`}>
            
            {view === 'shop' && (
                <>
                    <div className="flex justify-between items-center mb-6">
                        <h2 className="text-3xl font-extrabold text-gray-800 hidden lg:block">Aura Tech Shop</h2>
                        <button
                            onClick={() => setView('history')}
                            className="hidden lg:flex items-center text-md font-semibold text-gray-600 hover:text-indigo-600 transition"
                        >
                            <Clock size={20} className="mr-2"/> View Order History
                        </button>
                    </div>

                    {/* --- Filter/Sort Bar --- */}
                    <div className="flex flex-col sm:flex-row gap-4 mb-8 shadow-md p-4 bg-gray-50 rounded-xl">
                        
                        {/* Search Bar */}
                        <div className="relative flex-grow">
                            <input
                                type="text"
                                placeholder="Search products..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full py-2 pl-12 pr-4 text-md border border-gray-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500 transition duration-150"
                                aria-label="Search products"
                            />
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                        </div>
                        
                        {/* Category Filter Dropdown */}
                        <div className="relative">
                            <select
                                value={selectedCategory}
                                onChange={(e) => setSelectedCategory(e.target.value)}
                                className="appearance-none w-full sm:w-40 bg-white border border-gray-300 text-gray-700 py-2 pl-3 pr-8 rounded-lg leading-tight focus:outline-none focus:bg-white focus:border-indigo-500 cursor-pointer"
                            >
                                <option value="All">All Categories</option>
                                {CATEGORIES.filter(c => c !== 'All').map(category => (
                                    <option key={category} value={category}>{category}</option>
                                ))}
                            </select>
                            <Filter size={18} className="pointer-events-none absolute inset-y-0 right-7 top-1/2 transform -translate-y-1/2 text-gray-500"/>
                            <ChevronDown size={18} className="pointer-events-none absolute inset-y-0 right-2 top-1/2 transform -translate-y-1/2 text-gray-500"/>
                        </div>

                        {/* Sort Dropdown */}
                        <div className="relative">
                            <select
                                value={sortOption}
                                onChange={(e) => setSortOption(e.target.value)}
                                className="appearance-none w-full sm:w-44 bg-white border border-gray-300 text-gray-700 py-2 pl-3 pr-8 rounded-lg leading-tight focus:outline-none focus:bg-white focus:border-indigo-500 cursor-pointer"
                            >
                                <option value="default">Default Order</option>
                                <option value="price-asc">Price: Low to High</option>
                                <option value="price-desc">Price: High to Low</option>
                            </select>
                            <DollarSign size={18} className="pointer-events-none absolute inset-y-0 right-7 top-1/2 transform -translate-y-1/2 text-gray-500"/>
                            <ChevronDown size={18} className="pointer-events-none absolute inset-y-0 right-2 top-1/2 transform -translate-y-1/2 text-gray-500"/>
                        </div>
                    </div>

                    {/* MODIFIED: Changed grid columns for "few big" appearance */}
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-2 gap-6">
                        {filteredAndSortedProducts.length > 0 ? (
                            filteredAndSortedProducts.map(product => (
                                <ProductCard key={product.id} product={product} />
                            ))
                        ) : (
                            <div className="col-span-full text-center py-16 text-gray-500">
                                <p className="text-xl font-medium">No products match your current filters and search term.</p>
                                <p className="text-sm">Try broadening your search or selecting a different category.</p>
                            </div>
                        )}
                    </div>
                </>
            )}

            {view === 'history' && (
                <OrderHistory />
            )}
        </div>
        
        {/* --- Cart Sidebar (Only visible in 'shop' view) --- */}
        {view === 'shop' && (
             <div className={`
                fixed inset-0 z-50 transform transition-transform duration-300 lg:relative lg:inset-auto lg:translate-x-0 lg:w-96 lg:flex-shrink-0
                ${isCartOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'}
            `}>
                {/* Cart Overlay for Mobile */}
                <div
                    className={`fixed inset-0 bg-black bg-opacity-50 transition-opacity duration-300 lg:hidden ${isCartOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
                    onClick={() => setIsCartOpen(false)}
                />

                {/* Cart Panel */}
                <div className="relative h-full w-full max-w-lg lg:max-w-none ml-auto bg-white shadow-2xl p-6 rounded-l-xl lg:rounded-xl flex flex-col">
                    
                    {/* Cart Header */}
                    <div className="flex justify-between items-center pb-4 border-b border-indigo-100">
                        <h2 className="text-2xl font-bold text-gray-800 flex items-center">
                            <ShoppingCart size={24} className="mr-2 text-indigo-600" />
                            Shopping Cart
                            <span className="ml-2 text-sm font-medium text-indigo-500">({totalItems} items)</span>
                        </h2>
                        <button
                            onClick={() => setIsCartOpen(false)}
                            className="p-2 text-gray-400 hover:text-gray-600 transition lg:hidden"
                            aria-label="Close cart"
                        >
                            <X size={24} />
                        </button>
                    </div>

                    {/* NEW: User ID Display (Prominent) */}
                    {userId && (
                        <div className="mt-4 p-4 bg-indigo-50 border border-indigo-200 rounded-xl shadow-inner text-center">
                            <p className="text-sm text-indigo-700 font-semibold mb-1">Your Unique User ID</p>
                            <code className="bg-white p-1.5 rounded-lg text-lg font-mono text-indigo-900 border border-indigo-300 select-all block break-words">
                                {userId}
                            </code>
                        </div>
                    )}
                    
                    {/* Collaboration Manager */}
                    <CollaborationManager />

                    {/* Cart Items List */}
                    <div className="flex-grow my-4 overflow-y-auto pr-2">
                        {cart.length === 0 ? (
                            <div className="text-center py-12 text-gray-500">
                                <Package size={48} className="mx-auto mb-3" />
                                <p className="text-lg font-medium">Your cart is empty.</p>
                                <p className="text-sm">Start adding some amazing products!</p>
                            </div>
                        ) : (
                            cart.map(item => (
                                <CartItem
                                    key={item.id}
                                    item={item}
                                    product={findProduct(item.id)}
                                    updateQuantity={updateQuantity}
                                    removeFromCart={removeFromCart}
                                />
                            ))
                        )}
                    </div>

                    {/* Cart Summary & Checkout */}
                    <div className="pt-6 border-t border-indigo-100">
                        
                        {/* Discount Input */}
                        <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Discount Code (Try: SAVE10)
                            </label>
                            <div className="flex space-x-2">
                                <input
                                    type="text"
                                    value={discountCode}
                                    onChange={(e) => setDiscountCode(e.target.value.toUpperCase())}
                                    className="flex-grow border border-gray-300 rounded-lg p-2 focus:ring-indigo-500 focus:border-indigo-500"
                                    placeholder="Enter code"
                                    aria-label="Discount code input"
                                />
                                <button
                                    onClick={applyDiscount}
                                    disabled={!discountCode || discountApplied === 'VALID'}
                                    className="bg-indigo-500 text-white px-4 py-2 rounded-lg font-semibold hover:bg-indigo-600 transition duration-150 disabled:bg-gray-400"
                                >
                                    Apply
                                </button>
                            </div>
                            {discountApplied === 'VALID' && (
                                <p className="flex items-center text-sm text-green-600 mt-2">
                                    <CheckCircle size={16} className="mr-1" /> Discount applied! (10% Off)
                                </p>
                            )}
                            {discountApplied === 'INVALID' && (
                                 <p className="flex items-center text-sm text-red-600 mt-2">
                                    <XCircle size={16} className="mr-1" /> Invalid discount code.
                                </p>
                            )}
                        </div>

                        {/* Subtotal */}
                        <div className="flex justify-between items-center mb-2">
                            <span className="text-md font-medium text-gray-600">Subtotal:</span>
                            <span className="text-md font-medium text-gray-800">${subtotal.toFixed(2)}</span>
                        </div>
                        
                        {/* Discount Display */}
                        {discountApplied === 'VALID' && discountAmount > 0 && (
                            <div className="flex justify-between items-center mb-3">
                                <span className="text-md font-medium text-red-500">Discount:</span>
                                <span className="text-md font-bold text-red-500">- ${discountAmount.toFixed(2)}</span>
                            </div>
                        )}

                        {/* Total */}
                        <div className="flex justify-between items-center mb-4 p-3 bg-indigo-50 rounded-lg shadow-inner">
                            <span className="text-xl font-semibold text-gray-700">Order Total:</span>
                            <span className="text-3xl font-extrabold text-indigo-700">${total.toFixed(2)}</span>
                        </div>
                        
                        {/* Checkout Button */}
                      <button
                        disabled={cart.length === 0}
                        className="w-full bg-gradient-to-r from-green-500 to-teal-500 text-white py-3 rounded-lg font-bold text-lg hover:from-green-600 hover:to-teal-600 transition duration-150 disabled:bg-gray-400 shadow-xl shadow-green-200"
                        onClick={handleCheckout}
                      >
                        Proceed to Checkout
                      </button>
                      <p className="text-center text-xs text-gray-500 mt-2">
                        Stock will be updated in real-time.
                      </p>
                    </div>
                </div>
            </div>
        )}
      </div>
    </div>
  );
};

export default App;