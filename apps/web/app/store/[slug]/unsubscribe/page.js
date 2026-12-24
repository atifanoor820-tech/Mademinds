import StoreUnsubscribeView from "../../../../components/storefront/StoreUnsubscribeView";

export const metadata = { title: "Stop reminders", robots: { index: false, follow: false } };

export default async function StoreUnsubscribePage({ params }) {
  const { slug } = await params;
  return <StoreUnsubscribeView slug={slug} />;
}
