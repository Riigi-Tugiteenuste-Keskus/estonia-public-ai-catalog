# Agents and authority

Identifying an agent and knowing what it may do are separate questions. The planned [AI agent code](../data/entries/eesti-ai/ai-agent-code.json) would link an agent to a person. [Reason Reserve (Aruait)](../data/entries/assistants/reason-reserve-aruait.json) studies how a service provider could check permitted actions and ask a person for confirmation. Neither project gives an MCP client of the data portal the right to file an application for someone today.

## What the solutions do

| Solution | User and task | Confirmed limit |
| --- | --- | --- |
| [Bürokratt](../data/entries/assistants/burokratt.json) | A person asks about a service and can continue with a human agent. | The [Bürokratt page of RIA](https://www.ria.ee/riigi-infosusteem/tehisaru/burokratt) listed 20 institutions or websites on 25 May 2026. According to [Kratid.ee on Bürokratt](https://www.kratid.ee/burokratt), the site id.ee uses a large language model. |
| [Bürokratt LLM Module](../data/entries/assistants/burokratt-llm-module.json) | A developer defines knowledge sources and permitted API calls. | The module can choose tools, as its [guide to API tool calls](https://github.com/buerokratt/LLM-Module/blob/main/docs/API_TOOL_CALLING.md) shows. The [Bürokratt technical overview of 20 October 2026](https://github.com/buerokratt/Buerokratt-onboarding/blob/main/docs/architecture/implementation-status.md) lists unfinished parts of routing between institutions. |
| [Tallinn building permit agent](../data/entries/local-government/tallinn-building-permit-agent.json) | In a trial, an assistant for officials checks applications and helps draft design conditions. | A trial in the [list of Tallinn test projects](https://www.tallinn.ee/et/tallinnovatsioon/testimisprojektid). The source describes no public service and no right to decide. |
| [AI-TAB](../data/entries/eesti-ai/ai-tab.json) | RIA staff used a central platform of language models. | Eleven institutions were ready to join. The new target for the joint pilot is February 2027, according to the [Government Office report, page 7](https://www.eesti.ai/sites/default/files/documents/2026-12/Eesti.ai%20projektide%20kokkuv%C3%B5te%2010.12.2026.pdf#page=7). |
| [AI agent code](../data/entries/eesti-ai/ai-agent-code.json) | A service provider could check which person an agent is linked to. | The legal analysis is complete and the bill is in the Riigikogu, according to the [ministry news on the agent code](https://mkm.ee/uudised/valitsus-kiitis-heaks-tehisaruagentide-agendikoodi-loomise). The code does not replace authorisation. |
| [Reason Reserve (Aruait)](../data/entries/assistants/reason-reserve-aruait.json) | A service provider would check the extent of a mandate and the need for human confirmation. | The project runs from May 2026 to April 2028 with a budget of one million euros, according to the [RIA page on Reason Reserve](https://www.ria.ee/en/state-information-system/artificial-intelligence/reason-reserve-aruait). |

## Services that carry rights and data

Each of these services has its own task, and a general MCP connection does not replace them.

- [Pääsuke](../data/entries/public-service-data/paasuke.json) brings together the mandates of connected services.
- [X-tee](../data/entries/public-service-data/x-tee.json) carries data with rights set by the service owner.
- The [consent service](../data/entries/public-service-data/consent-service.json) lets a person allow one defined use of data.
- The [Data Tracker](../data/entries/public-service-data/data-tracker.json) shows the related queries to the person.
- The [EU Digital Identity Wallet](../data/entries/public-service-data/eudi-wallet-estonia.json) is planned for identification and for presenting credentials.

## Where a person checks the result

| Application | What AI produces | What the institution does with it |
| --- | --- | --- |
| [OTT](../data/entries/health-and-social/unemployment-insurance-fund-ott.json) of the Unemployment Insurance Fund | A forecast of the probability of finding work and of becoming unemployed again. | An adviser uses the estimate when working with the client, as described by the [Chancellor of Justice on OTT](https://www.oiguskantsler.ee/sites/default/files/2025-05/Prognoosimudeli%20OTT%20kasutamine%20Eesti%20Tootukassa%20toos.pdf). |
| [PRIA photo monitoring](../data/entries/environment-and-transport/photo-monitoring.json) | An assessment of whether a photo shows that a requirement is met. | An officer reviews the photos that the automatic check could not resolve, as described on the [PRIA page on area monitoring](https://www.pria.ee/infokeskus/pinnaseiresusteem). |
| [Solar park detection](../data/entries/environment-and-transport/solar-park-detection-model.json) of the Land and Spatial Development Board | Solar parks found by the model. | A cartographer checks the result before publication, as told in the [blog of the board on AI and maps](https://maaruum.ee/blogi/kuidas-aitab-tehisaru-kaarti-luua). |
| [BMVision Kidney](../data/entries/health-and-social/bmvision-kidney.json) at Tartu University Hospital | In a trial, scans of 4276 patients were analysed and kidney lesions that had not been described before were found in four patients. | These were trial results in the [hospital news on BMVision](https://www.kliinikum.ee/tehisintellekt-aitas-tartu-ulikooli-kliinikumis-avastada-neljal-patsiendil-markamata-jaanud-neerukasvaja/). The report gives no basis for counting the four findings as four confirmed cancer diagnoses. |
