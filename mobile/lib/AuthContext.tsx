import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

interface Boutique {
  id: string;
  nom: string;
  actif: boolean;
}

interface Admin {
  id: string;
  nom: string;
  email: string;
}

interface AuthContextType {
  boutique: Boutique | null;
  admin: Admin | null;
  setBoutique: (boutique: Boutique | null) => void;
  setAdmin: (admin: Admin | null) => void;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  boutique: null,
  admin: null,
  setBoutique: () => {},
  setAdmin: () => {},
  loading: true,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [boutique, setBoutiqueState] = useState<Boutique | null>(null);
  const [admin, setAdminState] = useState<Admin | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem("boutique"),
      AsyncStorage.getItem("admin"),
    ]).then(([storedBoutique, storedAdmin]) => {
      if (storedBoutique) setBoutiqueState(JSON.parse(storedBoutique));
      if (storedAdmin) setAdminState(JSON.parse(storedAdmin));
      setLoading(false);
    });
  }, []);

  function setBoutique(b: Boutique | null) {
    setBoutiqueState(b);
    if (b) {
      AsyncStorage.setItem("boutique", JSON.stringify(b));
    } else {
      AsyncStorage.removeItem("boutique");
    }
  }

  function setAdmin(a: Admin | null) {
    setAdminState(a);
    if (a) {
      AsyncStorage.setItem("admin", JSON.stringify(a));
    } else {
      AsyncStorage.removeItem("admin");
    }
  }

  return (
    <AuthContext.Provider value={{ boutique, admin, setBoutique, setAdmin, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}