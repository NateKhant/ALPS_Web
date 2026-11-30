export default function PartBIntro({ itemCount, onStart }: { itemCount: number; onStart: () => void }) {
  return (
    <section>
      <p className="eyebrow">Part B · Knowledge test</p>
      <h1>Before you start</h1>
      <div className="card">
        <ul className="plain-list rules">
          <li>There are <strong>{itemCount} questions</strong>, shown one at a time. Each has one correct answer.</li>
          <li>
            If you don't know the answer, choose <strong>"I don't know"</strong> instead of guessing.
          </li>
          <li>
            After each answer, say whether you are <strong>confident</strong> or <strong>not confident</strong> in it.
            You don't need to do this if you chose "I don't know".
          </li>
          <li>You can go back to earlier questions, and <strong>flag</strong> any question to check again before you submit.</li>
          <li>Please don't use AI tools, web search or notes. We only want to know what you know now.</li>
          <li>There is no time limit.</li>
        </ul>
      </div>
      <div className="notice" role="note">
        Once you start Part B, you <strong>cannot go back</strong> to Part A or change your earlier answers there.
      </div>
      <div className="actions">
        <button className="btn btn-primary btn-lg" onClick={onStart}>Start Part B</button>
      </div>
    </section>
  );
}
