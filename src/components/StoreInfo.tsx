import { links, site } from "@/lib/site";

export function StoreInfo() {
  return (
    <dl className="store-info">
      <div>
        <dt>Endereço</dt>
        <dd>
          <a href={links.maps} target="_blank" rel="noopener noreferrer">
            {site.address}
          </a>
        </dd>
      </div>
      <div>
        <dt>Horário</dt>
        <dd>{site.hours}</dd>
      </div>
      <div>
        <dt>Telefone e WhatsApp</dt>
        <dd>
          <a href={links.phone}>{site.phone}</a>
        </dd>
      </div>
      <div>
        <dt>Instagram</dt>
        <dd>
          <a href={links.instagram} target="_blank" rel="noopener noreferrer">
            @{site.instagram}
          </a>
        </dd>
      </div>
    </dl>
  );
}
