import ContentPage, { contentPageMetadata } from "@/components/ContentPage";

export const generateMetadata = () => contentPageMetadata("privacyPolicy");

export default function Page() {
  return <ContentPage pageKey="privacyPolicy" />;
}
