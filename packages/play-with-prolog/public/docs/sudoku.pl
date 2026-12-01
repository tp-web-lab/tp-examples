:- use_module(library(clpfd)). % <1>
:- use_module(library(random)).

solve(Clues, Rows) :-
    maplist(maplist(cell), Clues, Rows), % <2>
    append(Rows, Cells), Cells ins 1..9, % <3>
    maplist(all_different, Rows), % <4>
    transpose(Rows, Columns), maplist(all_different, Columns), % <5>
    Rows = [A,B,C,D,E,F,G,H,I],
    boxes(A,B,C), boxes(D,E,F), boxes(G,H,I),
    labeling([ff], Cells). % <6>

cell(0, _) :- !. % <7>
cell(Digit, Digit).

boxes([], [], []).
boxes([A,B,C|As], [D,E,F|Bs], [G,H,I|Cs]) :-
    all_different([A,B,C,D,E,F,G,H,I]), boxes(As,Bs,Cs). % <8>

challenge_grid([[5,3,0,0,7,0,0,0,0],[6,0,0,1,9,5,0,0,0],[0,9,8,0,0,0,0,6,0],
            [8,0,0,0,6,0,0,0,3],[4,0,0,8,0,3,0,0,1],[7,0,0,0,2,0,0,0,6],
            [0,6,0,0,0,0,2,8,0],[0,0,0,4,1,9,0,0,5],[0,0,0,0,8,0,0,7,9]]).

challenge(Clues, Solution) :-
    challenge_grid(Clues), % <9>
    solve(Clues, Solution).

random_challenge(Clues, Solution) :-
    challenge_grid(Seed),
    random_permutation([1,2,3,4,5,6,7,8,9], Digits),
    maplist(maplist(rename_digit([0|Digits])), Seed, Clues), % <10>
    solve(Clues, Solution).

rename_digit(Digits, Old, New) :- nth0(Old, Digits, New).

% Count only as far as a second solution. Return the first completion for display.
solution_check(Clues, Count, First) :-
    once(findnsols(2, Rows, solve(Clues, Rows), Solutions)), % <11>
    length(Solutions, Count),
    (Solutions = [First|_] -> true ; First = []).

generate_puzzle(Target, Clues, Solution) :-
    integer(Target), between(17, 81, Target),
    once(random_challenge(_, Solution)),
    numlist(1, 81, Positions), random_permutation(Positions, Order),
    carve(Order, 81, Target, Solution, Clues). % <12>

carve([], _, _, Grid, Grid).
carve([P|Ps], Count, Target, Grid, Clues) :-
    ( Count =< Target -> Clues = Grid
    ; R is (P-1)//9, C is (P-1) mod 9,
      nth0(R, Grid, Row, OtherRows), nth0(C, Row, _, OtherCells),
      nth0(C, NewRow, 0, OtherCells), nth0(R, Trial, NewRow, OtherRows),
      ( solution_check(Trial, 1, _) -> % <13>
          Next is Count-1, carve(Ps, Next, Target, Trial, Clues)
      ; carve(Ps, Count, Target, Grid, Clues)
      )
    ).
