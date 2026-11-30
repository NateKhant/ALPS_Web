import Assessment from "@/features/assessment/Assessment";
import { publicItemBank } from "@/server/item-bank";

// The questions are read on the server and handed to the browser without the answers.
export default function HomePage() {
  return <Assessment bank={publicItemBank()} />;
}
