import ContentPage, { contentPageMetadata } from "@/components/ContentPage";

export const generateMetadata = () => contentPageMetadata("faqs");

export default function Page() {
  return <ContentPage pageKey="faqs" />;
}
