import { StoreInfo } from "@/components/StoreInfo";
import { site } from "@/lib/site";

export function ShopFooter() {
  return (
    <footer className="shop-footer" id="loja">
      <StoreInfo />
      <p>
        {site.name}. <a href="/">Página inicial</a> <a href="/gerenciar">Área da loja</a>
      </p>
    </footer>
  );
}
