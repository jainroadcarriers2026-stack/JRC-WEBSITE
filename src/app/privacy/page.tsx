import type { Metadata } from "next";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy Policy", description: "How Jain Road Carriers uses the details you send with an enquiry." };

export default function Page() {
  const mail = <a href={`mailto:${site.email}`}>{site.email}</a>;
  return (
    <article className="prose">
      <h1>Privacy Policy</h1>
      {!site.privacyApproved && <p className="note">Draft for review. Jain Road Carriers must approve this wording before launch.</p>}
      <p>This policy explains how Jain Road Carriers (JRC) uses the details you give us through this website or on WhatsApp.</p>
      <h2>What we collect</h2>
      <p>Your name, mobile number and, if you choose, your company and email address. We also store the transport or storage requirement you describe, the date and time of your enquiry, where it came from and the consent you gave.</p>
      <h2>How we use it</h2>
      <p>To review your requirement, contact you about it, prepare a quotation and keep a record of our dealings. We send other service updates only if you tick the separate optional box.</p>
      <h2>What not to send</h2>
      <p>Please do not send classified defence information, payment details or identity documents through the forms. For hazardous material, our team will arrange a secure way to share the Safety Data Sheet.</p>
      <h2>Who can see it</h2>
      <p>JRC staff who handle your enquiry, and the hosting, email and messaging providers that carry it for us. If you message us on WhatsApp, WhatsApp’s own terms also apply. We do not sell your details.</p>
      <h2>How long we keep it</h2>
      <p>Closed enquiries are deleted automatically {site.retentionDays / 365} years after their last update. WhatsApp conversations held in our system are deleted on the same schedule.</p>
      <h2>Your choices</h2>
      <p>You can ask us to show, correct or delete your details, or withdraw your consent, by writing to {mail} with your enquiry reference. We will confirm once it is done.</p>
      <h2>Browser storage</h2>
      <p>This site has no advertising or analytics cookies. While you fill in a form, your answers are held in your browser tab so they are not lost, and are cleared when you submit or close the tab.</p>
    </article>
  );
}
