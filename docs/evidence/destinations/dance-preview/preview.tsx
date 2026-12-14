import { pulse } from 'local:choreography';

export const dance = {
  pulse,
  label: 'Offline demo · Simulated guests',
  title: 'How to join the dance',
  hint: 'Choose Dance, then Spin. Watch Tara join you.',
  guide: (
    <>
      <p>
        Open <strong>Dance</strong>. Try <strong>Spin</strong> and Tara will copy you. Choose{' '}
        <strong>Join</strong> beside Mira to walk over and sway with her.
      </p>
      <p>
        Turn on the beat in the dance panel. Choose <strong>Stop dancing</strong>, then walk away
        from Mira and Dev to hear the drums fade. Use <strong>Gather everyone</strong> to bring them
        closer again.
      </p>
      <p>
        Each space has a different rhythm. Try <strong>Tables</strong> to watch a game or open your
        own.
      </p>
    </>
  ),
};
