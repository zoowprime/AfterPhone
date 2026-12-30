import { Icon } from '../icons'

// Réponses d'une demande, rangées comme dans le formulaire
export default function Answers({ form, answers }) {
  return (
    <div className="pn-answers">
      {form.steps.map((step) => {
        const fields = step.fields.filter((f) => f.type !== 'agree' && answers[f.id] !== '' && answers[f.id] != null)
        if (!fields.length) return null
        return (
          <section key={step.id}>
            <h3>{step.title}</h3>
            <dl>
              {fields.map((f) => {
                const value = String(answers[f.id])
                const link = f.type === 'background' && /^https:\/\/\S+$/.test(value)
                return (
                  <div key={f.id} className={f.type === 'long' || f.type === 'background' ? 'is-wide' : ''}>
                    <dt>{f.label}</dt>
                    <dd>
                      {link ? (
                        <a className="pn-button" href={value} target="_blank" rel="noreferrer">
                          <Icon name="book" size={17} /> Ouvrir le Google Docs
                        </a>
                      ) : (
                        value
                      )}
                    </dd>
                  </div>
                )
              })}
            </dl>
          </section>
        )
      })}
    </div>
  )
}
