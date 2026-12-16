create table if not exists posts (
  id text primary key,
  caption text not null,
  image_url text not null,
  status text not null default 'ready' check (status in ('ready', 'sending', 'published', 'failed')),
  ig_media_id text,
  permalink text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);

insert into posts (id, caption, image_url, created_at) values
(
  'p_door',
  $$Face-out on the table by the door, for anyone with ten minutes and wet shoes.

A novel that starts in a kitchen. Essays that refuse a thesis. One slim book you can finish on the walk home.

The lights stay low on purpose.

#BookOme$$,
  'https://images.unsplash.com/photo-1463320726281-696a485928c7?auto=format&fit=crop&w=1080&h=1350&q=80&fm=jpg',
  '2026-12-14 07:00:00+00'
),
(
  'p_orbital',
  $$Staff note, written on the back of a receipt and left inside the book:

The middle of Orbital is the part people underline, then pretend they found it themselves.

Argue with the receipt if you want. That's what it's there for.

#BookOme #staffpick$$,
  'https://images.unsplash.com/photo-1471107340929-a87cd0f5b5f3?auto=format&fit=crop&w=1080&h=1350&q=80&fm=jpg',
  '2026-12-14 12:30:00+00'
),
(
  'p_rain',
  $$The poetry shelf moved closer to the window today.

Rain on the glass, and people staying longer than they meant to. The page and the weather were having the same argument.

#BookOme #poetry$$,
  'https://images.unsplash.com/photo-1519682337058-a94d519337bc?auto=format&fit=crop&w=1080&h=1350&q=80&fm=jpg',
  '2026-12-15 06:40:00+00'
),
(
  'p_sunday',
  $$Closed Sunday.

This is still taped to the window, at eye height:

Bring back the book that annoyed you. We want to know why.

#BookOme$$,
  'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=1080&h=1350&q=80&fm=jpg',
  '2026-12-15 15:10:00+00'
),
(
  'p_ticket',
  $$Used copy of The Left Hand of Darkness. A tram ticket still in chapter four, dated 2019.

We left it there.

#BookOme #usedbooks$$,
  'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=1080&h=1350&q=80&fm=jpg',
  '2026-12-16 05:20:00+00'
),
(
  'p_lamp',
  $$The lamp in the window means we're still open.

Last night that was twenty minutes past close, one paperback, and the kettle clicking off on its own.

#BookOme$$,
  'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?auto=format&fit=crop&w=1080&h=1350&q=80&fm=jpg',
  '2026-12-16 16:05:00+00'
);
