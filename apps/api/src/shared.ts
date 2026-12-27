import {
  Controller,
  Delete,
  Get,
  Header,
  Injectable,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import { readStory } from "@allegedly/contracts";
import { Subject, WorkOSGuard } from "./auth.js";
import { openLink } from "./guests.js";
import { stepOf } from "./social.js";
import { Database } from "./workspace.js";

const shown = 60;

/** Stories a signed-in friend chose to keep. */
@Injectable()
export class SharedService {
  constructor(private readonly db: Database) {}

  /** Only what still opens. A closed link takes its title away as well. */
  async list(subject: string) {
    const kept = await this.db.guestSession.findMany({
      where: {
        user: { subject },
        waiting: false,
        removedAt: null,
        expiresAt: { gt: new Date() },
        invitation: openLink(),
      },
      orderBy: [{ keptAt: "desc" }, { id: "asc" }],
      take: shown,
      select: {
        id: true,
        slideKey: true,
        finished: true,
        invitation: {
          select: {
            gist: { select: { published: { select: { document: true } } } },
          },
        },
      },
    });
    return kept.flatMap(({ id, slideKey, finished, invitation }) => {
      const version = invitation.gist.published;
      if (!version) return [];
      const story = readStory(version.document);
      return [
        {
          id,
          title: story.title,
          slides: story.slides.length,
          step: stepOf(story, slideKey),
          finished,
        },
      ];
    });
  }

  /** Take a story off the Desk. The browser that opened the link still can. */
  async drop(subject: string, id: string) {
    const { count } = await this.db.guestSession.updateMany({
      where: { id, user: { subject } },
      data: { userId: null, keptAt: null },
    });
    if (!count) throw new NotFoundException();
  }
}

@ApiBearerAuth()
@UseGuards(WorkOSGuard)
@Controller("shared")
export class SharedController {
  constructor(private readonly shared: SharedService) {}
  @Get()
  @Header("Cache-Control", "no-store")
  list(@Subject() subject: string) {
    return this.shared.list(subject);
  }
  @Delete(":id") drop(
    @Subject() subject: string,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.shared.drop(subject, id);
  }
}
