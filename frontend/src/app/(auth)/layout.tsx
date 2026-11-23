// The customer's log in and create-an-account pages (Public-v2-SignIn) have no navigation pill and no footer: the page is the split of the
// form and the photograph, and the logo above the form leads home. The container is the "page" the layout's widths are measured against.
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return <div className="@container/page min-h-dvh bg-paper font-ui text-ink">{children}</div>;
}
