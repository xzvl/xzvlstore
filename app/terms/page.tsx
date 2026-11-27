import ContentPage, { contentPageMetadata } from "@/components/ContentPage";

export const generateMetadata = () => contentPageMetadata("terms");

export default function Page() {
  return <ContentPage pageKey="terms" />;
}
