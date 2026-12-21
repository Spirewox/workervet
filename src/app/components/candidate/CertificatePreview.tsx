import logo from "../../../wv/logo/primary.svg";
import symbol from "../../../wv/graphics/symbol-blue.svg";
import { FlatIcon, traitIcon } from "../brand/icons";
import { certificateLine, issuedOn, type CertificateData } from "../../lib/certificate";

/** The certificate as it will be issued. Before it is bought it is a specimen, and says so. */
export const CertificatePreview = ({ specimen, ...data }: Omit<CertificateData, "certId" | "issued"> & {
  certId?: string; issued?: Date; specimen?: boolean;
}) => (
  <div className="wv-cert-frame">
    <article className="wv-cert" aria-label={specimen ? "Specimen of your certificate" : "Your certificate"}>
      <header>
        <img src={logo} alt="Workervet" />
        <span className="wv-label">{specimen ? "Specimen" : "Workplace character, on record"}</span>
      </header>
      <p className="wv-cert__lead">This certifies that</p>
      <h3 className="wv-cert__name" style={{ "--letters": Math.max(9, data.name.length) } as React.CSSProperties}>{data.name}</h3>
      <p className="wv-cert__line">{certificateLine(data)}</p>
      <ul className="wv-cert__traits">
        {data.traits.map((t) => (
          <li key={t.skill_name}>
            <FlatIcon name={traitIcon(t.skill_name)} className="" />
            <span><b>{t.skill_name}</b><strong>{t.percentage}%</strong></span>
          </li>
        ))}
      </ul>
      <img className="wv-cert__symbol" src={symbol} alt="" />
      <p className="wv-cert__record">
        <span>{specimen ? "WV-0000" : data.certId} · {data.source}</span>
        <span>{specimen || !data.issued ? "Issued when you buy it" : `Issued ${issuedOn(data.issued)}`}</span>
      </p>
    </article>
  </div>
);
