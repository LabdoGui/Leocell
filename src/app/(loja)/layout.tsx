import { LogoDefs } from "@/brand/Logo";
import "./shop.css";

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <LogoDefs />
      {children}
    </>
  );
}
