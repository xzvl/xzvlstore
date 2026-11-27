import ContentPage, { contentPageMetadata } from "@/components/ContentPage";

export const generateMetadata = () => contentPageMetadata("howToUse");

export default function Page() {
  return <ContentPage pageKey="howToUse" />;
}
