import { createContext, useContext, useState } from "react";
import type { Dispatch, ReactNode, SetStateAction } from "react";

const AdminLayoutContext = createContext<{
  isSidebarOpen: boolean;
  setIsSidebarOpen: Dispatch<SetStateAction<boolean>>;
  isDetailsOpen: boolean;
  setIsDetailsOpen: Dispatch<SetStateAction<boolean>>;
} | null>(null);

export function AdminLayoutProvider({ children }: { children: ReactNode }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isDetailsOpen, setIsDetailsOpen] = useState(true);
  const value = { isSidebarOpen, setIsSidebarOpen, isDetailsOpen, setIsDetailsOpen };
  return <AdminLayoutContext.Provider value={value}>{children}</AdminLayoutContext.Provider>;
}

export function useAdminLayout() {
  const context = useContext(AdminLayoutContext);
  if (!context) throw new Error("Admin layout context is unavailable");
  return context;
}
