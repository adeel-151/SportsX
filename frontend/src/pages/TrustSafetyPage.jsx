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
    <PageFrame className="narrow-page trust-safety-page">
      <PageHeader
        eyebrow="Community guidance"
        title="Trust &amp; Safety"
        description="Practical guidance for buying and selling sports equipment on SportX. Read the payment and handover details before placing an order."
      />

      <div className="trust-safety-notice">
        <Icon name="shield" size={22} />
        <div>
          <strong>Know what SportX currently does—and does not—provide</strong>
          <p>
            SportX helps members discover listings, message each other, record orders, and submit
            reports. Orders currently use cash at meetup or cash on delivery. SportX does not
            process or hold payments, arrange delivery, guarantee item condition, or provide a
            refund or dispute-resolution service.
          </p>
        </div>
      </div>

      <section className="panel trust-safety-section">
        <div className="panel-heading">
          <div>
            <h2>Before you agree to a handover</h2>
            <p>Use these precautions and make sure both people understand the arrangement.</p>
          </div>
        </div>
        <div className="trust-safety-practices">
          {safetyPractices.map((practice, index) => (
            <article key={practice.title}>
              <span className="trust-safety-number">0{index + 1}</span>
              <div>
                <h3>{practice.title}</h3>
                <p>{practice.text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="panel trust-safety-section">
        <div className="panel-heading">
          <div>
            <h2>Payment and delivery expectations</h2>
            <p>Choose and confirm the arrangement directly with the other member.</p>
          </div>
        </div>
        <div className="trust-safety-payment-grid">
          <article>
            <h3>Cash at meetup</h3>
            <p>
              Meet in person, inspect the equipment, and pay the seller directly only if you are
              comfortable proceeding.
            </p>
          </article>
          <article>
            <h3>Cash on delivery</h3>
            <p>
              The order form records this as the selected option, but SportX does not arrange a
              carrier or collect the payment. Confirm who will deliver, the total amount, and how
              inspection and payment will work before placing the order.
            </p>
          </article>
        </div>
        <p className="trust-safety-disclaimer">
          An order status in SportX is a record of the transaction workflow, not proof that money
          was collected or that an item was delivered.
        </p>
      </section>

      <section className="panel trust-safety-section">
        <div className="panel-heading">
          <div>
            <h2>See something concerning?</h2>
            <p>Reports help the moderation team review listings and member accounts.</p>
          </div>
        </div>
        <div className="trust-safety-report-copy">
          <p>
            Use <strong>Report this listing</strong> in a product's details to report misleading
            information, counterfeit concerns, spam, or inappropriate content. Include clear,
            relevant details so the team can assess the report.
          </p>
          <p>
            Reports are reviewed by administrators, but SportX does not promise a response time or
            a particular outcome. If you have an order concern, keep the order number and relevant
            messages, and contact the other member through SportX.
          </p>
          <a className="primary-action page-action" href="#/">Browse listings</a>
        </div>
      </section>
    </PageFrame>
  )
}
