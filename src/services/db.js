import { 
  doc, 
  setDoc, 
  getDoc, 
  updateDoc, 
  collection, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  addDoc, 
  limit,
  serverTimestamp 
} from "firebase/firestore";
import { db } from "./firebase";

// --- Companies / Tenants ---
export const getCompany = async (companyId) => {
  const docRef = doc(db, "companies", companyId);
  const docSnap = await getDoc(docRef);
  return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } : null;
};

export const createCompany = async (companyId, companyData) => {
  const docRef = doc(db, "companies", companyId);
  await setDoc(docRef, {
    ...companyData,
    createdAt: serverTimestamp(),
  });
};

export const getCompanies = async () => {
  const colRef = collection(db, "companies");
  const snap = await getDocs(colRef);
  return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
};

// --- Features ---
export const getFeatures = async (companyId) => {
  const docRef = doc(db, "companies", companyId, "features", "active");
  const docSnap = await getDoc(docRef);
  return docSnap.exists() ? docSnap.data() : {};
};

export const updateFeatures = async (companyId, features) => {
  const docRef = doc(db, "companies", companyId, "features", "active");
  await setDoc(docRef, features, { merge: true });
};

// --- Branches ---
export const getBranches = async (companyId) => {
  const colRef = collection(db, "companies", companyId, "branches");
  const snap = await getDocs(colRef);
  return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
};

export const createBranch = async (companyId, branchId, branchData) => {
  const docRef = doc(db, "companies", companyId, "branches", branchId);
  await setDoc(docRef, {
    ...branchData,
    createdAt: serverTimestamp(),
  });
};

export const updateBranch = async (companyId, branchId, branchData) => {
  const docRef = doc(db, "companies", companyId, "branches", branchId);
  await updateDoc(docRef, branchData);
};

// --- Users / Staff ---
export const getUserProfile = async (companyId, userId) => {
  const docRef = doc(db, "companies", companyId, "users", userId);
  const docSnap = await getDoc(docRef);
  return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } : null;
};

export const createUserProfile = async (companyId, userId, userData) => {
  const docRef = doc(db, "companies", companyId, "users", userId);
  await setDoc(docRef, {
    ...userData,
    createdAt: serverTimestamp(),
  });
};

export const updateUserProfile = async (companyId, userId, userData) => {
  const docRef = doc(db, "companies", companyId, "users", userId);
  await updateDoc(docRef, userData);
};

export const getCompanyStaff = async (companyId) => {
  const colRef = collection(db, "companies", companyId, "users");
  const snap = await getDocs(colRef);
  return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
};

// --- Products ---
export const getProducts = async (companyId) => {
  const colRef = collection(db, "companies", companyId, "products");
  const snap = await getDocs(colRef);
  return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
};

export const createProduct = async (companyId, productData) => {
  const colRef = collection(db, "companies", companyId, "products");
  const docRef = await addDoc(colRef, {
    ...productData,
    createdAt: serverTimestamp(),
  });
  return docRef.id;
};

export const updateProduct = async (companyId, productId, productData) => {
  const docRef = doc(db, "companies", companyId, "products", productId);
  await updateDoc(docRef, productData);
};

// --- Audit Inventory/Sales Logging ---
export const writeAuditLog = async (companyId, logData) => {
  const colRef = collection(db, "companies", companyId, "logs");
  await addDoc(colRef, {
    ...logData,
    timestamp: serverTimestamp(),
  });
};

export const getAuditLogs = async (companyId, count = 100) => {
  const colRef = collection(db, "companies", companyId, "logs");
  const q = query(colRef, orderBy("timestamp", "desc"), limit(count));
  const snap = await getDocs(q);
  return snap.docs.map(doc => {
    const data = doc.data();
    return {
      id: doc.id,
      ...data,
      timestamp: data.timestamp ? data.timestamp.toDate().toISOString() : new Date().toISOString(),
    };
  });
};

// --- Transactions / Checkout History ---
export const getTransactions = async (companyId, count = 100) => {
  const colRef = collection(db, "companies", companyId, "transactions");
  const q = query(colRef, orderBy("timestamp", "desc"), limit(count));
  const snap = await getDocs(q);
  return snap.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  }));
};

// --- Receipt Templates ---
export const getReceiptTemplate = async (companyId, templateId) => {
  const docRef = doc(db, "companies", companyId, "receipts", templateId);
  const docSnap = await getDoc(docRef);
  return docSnap.exists() ? docSnap.data() : null;
};

export const saveReceiptTemplate = async (companyId, templateId, templateData) => {
  const docRef = doc(db, "companies", companyId, "receipts", templateId);
  await setDoc(docRef, {
    ...templateData,
    updatedAt: serverTimestamp(),
  }, { merge: true });
};

// --- Expenses ---
export const getExpenses = async (companyId) => {
  const colRef = collection(db, "companies", companyId, "expenses");
  const snap = await getDocs(colRef);
  return snap.docs.map(doc => ({ id: doc.id, ...doc.data() })).sort((a, b) => b.date.localeCompare(a.date));
};

export const createExpense = async (companyId, expenseData) => {
  const colRef = collection(db, "companies", companyId, "expenses");
  const docRef = await addDoc(colRef, {
    ...expenseData,
    createdAt: serverTimestamp()
  });
  return docRef.id;
};

// --- Members ---
export const getMembers = async (companyId) => {
  const colRef = collection(db, "companies", companyId, "members");
  const snap = await getDocs(colRef);
  return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
};

export const createMember = async (companyId, memberData) => {
  const colRef = collection(db, "companies", companyId, "members");
  const docRef = await addDoc(colRef, {
    ...memberData,
    createdAt: serverTimestamp()
  });
  return docRef.id;
};

export const updateMemberBalance = async (companyId, memberId, delta) => {
  const docRef = doc(db, "companies", companyId, "members", memberId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) throw new Error("Member not found");
  const currentBalance = snap.data().balance || 0;
  const nextBalance = currentBalance + delta;
  await updateDoc(docRef, { balance: nextBalance });
  return nextBalance;
};

// --- Cash Drawer Shifts ---
export const getCashDrawerLogs = async (companyId) => {
  const colRef = collection(db, "companies", companyId, "cashDrawerLogs");
  const snap = await getDocs(colRef);
  return snap.docs.map(doc => ({ id: doc.id, ...doc.data() })).sort((a, b) => b.closeTime.localeCompare(a.closeTime));
};

export const createCashDrawerLog = async (companyId, logData) => {
  const colRef = collection(db, "companies", companyId, "cashDrawerLogs");
  const docRef = await addDoc(colRef, {
    ...logData,
    timestamp: serverTimestamp()
  });
  return docRef.id;
};
