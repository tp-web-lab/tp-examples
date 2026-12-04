:- use_module(library(clpfd)).

% Count only far enough to distinguish a unique answer from ambiguity.
evaluate(Puzzle, Count, First) :-
    once(findnsols(2,S,solve(Puzzle,S),Answers)), length(Answers,Count),
    (Answers=[First|_] -> true ; First=[]).

% Enumerate only the small teaching example. Each stage adds one constraint.
stage_result(Stage, Count, Options) :-
    example(P), stage_count(Max), between(1,Max,Stage),
    findall(S,candidate(P,Stage,S),Answers),length(Answers,Count),
    transpose(Answers,Columns),maplist(sort,Columns,Options).

% Show an assignment accepted by the preceding rules but excluded by the new one.
rejected(Stage, Trial) :-
    example(P), rejected(P, Stage, Trial).
rejected(P, Stage, Trial) :-
    stage_count(Max), between(2,Max,Stage), Prev is Stage-1,
    once((candidate(P,Prev,Trial), \+ candidate(P,Stage,Trial))).
