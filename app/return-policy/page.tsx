import ContentPage, { contentPageMetadata } from "@/components/ContentPage";

export const generateMetadata = () => contentPageMetadata("returnPolicy");

export default function Page() {
  return <ContentPage pageKey="returnPolicy" />;
}
