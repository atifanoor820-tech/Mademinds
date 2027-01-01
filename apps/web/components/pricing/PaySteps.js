import "../../app/pricing-shared.css";

/** What the visitor pays and when, so nobody has to work it out. */
export default function PaySteps({ price, zero, yearly, copy: c, Amount }) {
  const steps = yearly
    ? [
        [c.start, c.halfBundle, price?.annualStart],
        [c.launch, c.otherHalf, price?.annualLaunch],
        [c.nextYear, "", c.included],
      ]
    : [
        [c.start, c.halfSetup, price?.monthlyStart],
        [c.launch, c.otherHalf, price?.monthlyLaunch],
        [c.freeStep, "", zero],
        [c.after, "", price?.monthly],
      ];
  return (
    <dl className="mm-paysteps">
      {steps.map(([label, note, value]) => (
        <div key={label}>
          <dt>
            {label}
            {note ? <small>{note}</small> : null}
          </dt>
          <dd>
            <Amount value={value} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
