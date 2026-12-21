import { siteConfig } from '../config/site'

export default function SiteComplianceFooter({ className }: { className: string }) {
  const { name, compliance } = siteConfig
  return (
    <footer className={'site-compliance ' + className}>
      <span className="copyright">
        © {new Date().getFullYear()} {name}
      </span>
      {compliance.visible && (
        <a href={compliance.href} target="_blank" rel="noopener noreferrer">
          <img src="/beian-icon.png" alt="" width="20" height="22" />
          <span>ICP备案：{compliance.text}</span>
        </a>
      )}
    </footer>
  )
}
