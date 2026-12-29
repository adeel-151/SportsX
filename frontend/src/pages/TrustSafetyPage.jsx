import Icon from '../components/Icon'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'

const safetyPractices = [
  {
    title: 'Choose a safe handover',
    text: 'For a meetup, choose a busy public place and a time that works for you. Consider bringing someone you trust.',
  },
  {
    title: 'Inspect before paying',
    text: 'Check the item, condition, size, and agreed price in person before handing over cash. Ask the seller questions before you meet.',
  },
  {
    title: 'Keep communication on SportX',
    text: 'Use SportX messages to confirm the item, price, location, and handover plan. Avoid sharing passwords, verification codes, or unnecessary personal information.',
  },
]

export default function TrustSafetyPage() {
  return (
    <PageFrame narrow>
      <PageHeader
        eyebrow="Community guidance"
        title="Trust & Safety"
        description="Practical guidance for buying and selling sports equipment on SportX. Read the payment and handover details before placing an order."
      />

      <div className="rounded-lg mb-6 grid grid-cols-[24px_minmax(0,1fr)] gap-3.5 border border-sx-primary/25 bg-sx-primary-soft p-5 text-sx-ink">
        <Icon name="shield" size={22} className="mt-0.5 text-sx-primary-text" />
        <div>
          <strong className="block font-display text-sm font-extrabold text-sx-ink">
            Know what SportX currently does—and does not—provide
          </strong>
          <p className="mt-1.5 text-xs leading-6 text-sx-muted md:text-sm">
            SportX helps members discover listings, message each other, record orders, and submit
            reports. Orders currently use cash at meetup or cash on delivery. SportX does not
            process or hold payments, arrange delivery, guarantee item condition, or provide a
            refund or dispute-resolution service.
          </p>
        </div>
      </div>

      <section className="rounded-lg mb-6 overflow-hidden border border-sx-border bg-white shadow-sm">
        <div className="border-b border-sx-border px-5 py-4 md:px-6">
          <h2 className="m-0 font-display text-lg font-bold text-sx-ink">
            Before you agree to a handover
          </h2>
          <p className="mt-1 text-xs text-sx-muted">
            Use these precautions and make sure both people understand the arrangement.
          </p>
        </div>
        <div className="divide-y divide-sx-border px-5 md:px-6">
          {safetyPractices.map((practice, index) => (
            <article key={practice.title} className="grid grid-cols-[36px_minmax(0,1fr)] gap-3 py-5">
              <span className="font-display text-lg font-extrabold text-sx-primary-text">
                0{index + 1}
              </span>
              <div>
                <h3 className="m-0 font-display text-base font-bold text-sx-ink">
                  {practice.title}
                </h3>
                <p className="mt-1.5 text-sm leading-6 text-sx-muted">{practice.text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-lg mb-6 overflow-hidden border border-sx-border bg-white shadow-sm">
        <div className="border-b border-sx-border px-5 py-4 md:px-6">
          <h2 className="m-0 font-display text-lg font-bold text-sx-ink">
            Payment and delivery expectations
          </h2>
          <p className="mt-1 text-xs text-sx-muted">
            Choose and confirm the arrangement directly with the other member.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2 md:p-6">
          <article className="rounded-lg border border-sx-border bg-sx-canvas p-5">
            <h3 className="m-0 font-display text-base font-bold text-sx-ink">Cash at meetup</h3>
            <p className="mt-2 text-sm leading-6 text-sx-muted">
              Meet in person, inspect the equipment, and pay the seller directly only if you are
              comfortable proceeding.
            </p>
          </article>
          <article className="rounded-lg border border-sx-border bg-sx-canvas p-5">
            <h3 className="m-0 font-display text-base font-bold text-sx-ink">Cash on delivery</h3>
            <p className="mt-2 text-sm leading-6 text-sx-muted">
              The order form records this as the selected option, but SportX does not arrange a
              carrier or collect the payment. Confirm who will deliver, the total amount, and how
              inspection and payment will work before placing the order.
            </p>
          </article>
        </div>
        <p className="rounded-md mx-5 mb-5 border-l-2 border-sx-accent bg-sx-ink px-4 py-3 text-xs leading-6 text-white/85 md:mx-6 md:mb-6">
          An order status in SportX is a record of the transaction workflow, not proof that money
          was collected or that an item was delivered.
        </p>
      </section>

      <section className="rounded-lg overflow-hidden border border-sx-border bg-white shadow-sm">
        <div className="border-b border-sx-border px-5 py-4 md:px-6">
          <h2 className="m-0 font-display text-lg font-bold text-sx-ink">
            See something concerning?
          </h2>
          <p className="mt-1 text-xs text-sx-muted">
            Reports help the moderation team review listings and member accounts.
          </p>
        </div>
        <div className="flex flex-col gap-3 p-5 text-sm leading-6 text-sx-muted md:p-6">
          <p className="m-0">
            Use <strong className="text-sx-ink">Report this listing</strong> in a product&apos;s
            details to report misleading information, counterfeit concerns, spam, or inappropriate
            content. Include clear, relevant details so the team can assess the report.
          </p>
          <p className="m-0">
            Reports are reviewed by administrators, but SportX does not promise a response time or
            a particular outcome. If you have an order concern, keep the order number and relevant
            messages, and contact the other member through SportX.
          </p>
          <div className="pt-2">
            <a
              className="rounded-md inline-flex h-11 items-center justify-center border border-sx-primary bg-sx-primary px-6 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
              href="#/"
            >
              Browse listings
            </a>
          </div>
        </div>
      </section>
    </PageFrame>
  )
}
